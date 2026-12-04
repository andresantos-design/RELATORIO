import React, { useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  ClipboardCheck,
  Copy,
  Check,
  Save,
  History,
  Printer,
  RotateCcw,
  ShieldAlert,
  Truck,
  FileText,
  Clock,
  CloudCheck,
  Loader2,
  LogIn,
  LogOut,
} from 'lucide-react';
import { ShiftReportForm } from './types/report';
import {
  SHIFT_OPTIONS,
  detectCurrentShift,
  getTodayISO,
  generateFormattedReport,
} from './utils/formatReport';
import { FleetListManager } from './components/FleetListManager';
import { HistoryModal } from './components/HistoryModal';
import { AuthModal } from './components/AuthModal';
import { PrintSheet } from './components/PrintSheet';
import { supabase } from './lib/supabase';

const INITIAL_FORM = (): ShiftReportForm => ({
  periodo: detectCurrentShift(),
  dataTurno: getTodayISO(),
  seniores: '',
  ptsEmitidas: '0',
  teveVazamento: false,
  detalheVazamento: '',
  usouMantas: false,
  detalheMantas: '',
  ocorrenciaTurno: '',
  frotasForaServico: [
    { id: '1', prefixo: '2131', motivo: 'Problema elétrico e vazamento no motor.' },
    { id: '2', prefixo: '2161', motivo: 'Imobilizado pela manutenção, sem informações adicionais.' },
    { id: '3', prefixo: '1437', motivo: 'Vazamento de água no radiador.' },
    { id: '4', prefixo: '1514', motivo: 'Vazamento na giratória da válvula da plataforma.' },
    { id: '5', prefixo: '2164', motivo: 'Em serviço externo.' },
    { id: '6', prefixo: '2177', motivo: 'Em serviço externo.' },
  ],
  frotasHibernacao: [
    { id: 'h1', prefixo: '2122', motivo: 'Em modo de hibernação.' },
    { id: 'h2', prefixo: '2140', motivo: 'Em modo de hibernação.' },
    { id: 'h3', prefixo: '2145', motivo: 'Em modo de hibernação.' },
  ],
  observacoesExtra: '',
  liderServico: '',
});

export function App() {
  const [form, setForm] = useState<ShiftReportForm>(INITIAL_FORM);
  const [previewMode, setPreviewMode] = useState<'whatsapp' | 'plain'>('whatsapp');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [pendingAction, setPendingAction] = useState<'save' | 'history' | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const formattedOutput = generateFormattedReport(form, previewMode);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('Não foi possível copiar automaticamente. Selecione o texto na pré-visualização.');
    }
  };

  const executeSaveSupabase = async () => {
    setSaving(true);
    setSavedToast(null);

    const payload = {
      periodo: form.periodo,
      data_turno: form.dataTurno,
      seniores: form.seniores,
      pts_emitidas: form.ptsEmitidas,
      teve_vazamento: form.teveVazamento,
      detalhe_vazamento: form.detalheVazamento,
      usou_mantas: form.usouMantas,
      detalhe_mantas: form.detalheMantas,
      ocorrencia_turno: form.ocorrenciaTurno,
      frotas_fora_servico: form.frotasForaServico,
      frotas_hibernacao: form.frotasHibernacao,
      observacoes_extra: form.observacoesExtra,
      lider_servico: form.liderServico,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = form.id
      ? await supabase
          .from('shift_reports')
          .update(payload)
          .eq('id', form.id)
          .select()
          .single()
      : await supabase.from('shift_reports').insert(payload).select().single();

    setSaving(false);

    if (error) {
      alert(`Falha ao salvar no Supabase: ${error.message}`);
      return;
    }

    if (data?.id) {
      setForm((prev) => ({ ...prev, id: data.id }));
    }

    setSavedToast('Relatório salvo no Supabase com sucesso!');
    setTimeout(() => setSavedToast(null), 3500);
  };

  const handleSaveSupabase = async () => {
    if (!session) {
      if (isGuest) {
        setSavedToast(
          'Modo convidado local ativo. Faça login ou configure o Supabase para salvar no banco.'
        );
        setTimeout(() => setSavedToast(null), 3500);
        return;
      }
      setPendingAction('save');
      setIsAuthOpen(true);
      return;
    }
    await executeSaveSupabase();
  };

  const handleOpenHistory = () => {
    if (!session) {
      if (isGuest) {
        setSavedToast(
          'Modo convidado local ativo. Faça login ou configure o Supabase para acessar o histórico.'
        );
        setTimeout(() => setSavedToast(null), 3500);
        return;
      }
      setPendingAction('history');
      setIsAuthOpen(true);
      return;
    }
    setIsHistoryOpen(true);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setIsGuest(false);
    setSavedToast('Sessão encerrada.');
    setTimeout(() => setSavedToast(null), 2500);
  };

  const handleReset = () => {
    if (!window.confirm('Deseja iniciar um novo relatório limpo para o turno atual?')) {
      return;
    }
    setForm({
      ...INITIAL_FORM(),
      frotasForaServico: [],
      frotasHibernacao: [],
    });
  };

  const handleLoadFleetsOnly = (historical: ShiftReportForm) => {
    setForm((prev) => ({
      ...prev,
      id: undefined,
      frotasForaServico: historical.frotasForaServico.map((f) => ({
        ...f,
        id: crypto.randomUUID(),
      })),
      frotasHibernacao: historical.frotasHibernacao.map((f) => ({
        ...f,
        id: crypto.randomUUID(),
      })),
    }));
    setSavedToast('Frotas importadas do turno anterior!');
    setTimeout(() => setSavedToast(null), 3000);
  };

  return (
    <>
      <div className="min-h-screen flex flex-col no-print">
        <header className="bg-emerald-950 text-white border-b border-emerald-800 sticky top-0 z-30 shadow-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-emerald-950 flex items-center justify-center font-bold shadow-xs">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
                  Livro de Ocorrência Digital
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {session || isGuest ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-emerald-900 hover:bg-emerald-800 text-emerald-200 border border-emerald-700 rounded-lg transition cursor-pointer"
                  title={
                    session
                      ? `Conectado como ${session.user.is_anonymous ? 'Convidado (JWT)' : session.user.email || 'usuário'} (Sair)`
                      : 'Modo Convidado (Sair)'
                  }
                >
                  <LogOut className="w-4 h-4 text-emerald-300" />
                  <span className="hidden md:inline max-w-[140px] truncate">
                    {session
                      ? session.user.is_anonymous
                        ? 'Convidado'
                        : session.user.email
                      : 'Convidado'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPendingAction(null);
                    setIsAuthOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 rounded-lg transition cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Entrar</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenHistory}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 rounded-lg transition cursor-pointer"
              >
                <History className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Histórico</span>
              </button>

              <button
                type="button"
                onClick={handleSaveSupabase}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-emerald-950 rounded-lg transition shadow-xs cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? 'Salvando...' : 'Salvar Turno'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium bg-emerald-900 hover:bg-emerald-800 text-white border border-emerald-700 rounded-lg transition cursor-pointer"
                title="Imprimir ou Salvar PDF"
              >
                <Printer className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium bg-emerald-900 hover:bg-red-900/80 text-emerald-200 hover:text-white border border-emerald-700 rounded-lg transition cursor-pointer"
                title="Limpar formulário"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {savedToast && (
          <div className="bg-emerald-700 text-white text-xs sm:text-sm font-medium py-2 px-4 text-center flex items-center justify-center gap-2 shadow-sm">
            <CloudCheck className="w-4 h-4 text-amber-300" />
            {savedToast}
          </div>
        )}

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Clock className="w-5 h-5 text-emerald-700" />
                <h2 className="font-bold text-slate-900">1. Identificação do Turno</h2>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Período do Turno
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2.5">
                  {SHIFT_OPTIONS.map((opt) => {
                    const active = form.periodo === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setForm({ ...form, periodo: opt.value })}
                        className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-emerald-900 border-emerald-900 text-white shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div
                          className={`text-[11px] ${
                            active ? 'text-amber-300 font-medium' : 'text-slate-500'
                          }`}
                        >
                          {opt.hours}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={form.periodo}
                  onChange={(e) => setForm({ ...form, periodo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    value={form.dataTurno}
                    onChange={(e) => setForm({ ...form, dataTurno: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    PT&apos;S EMITIDAS
                  </label>
                  <input
                    type="text"
                    value={form.ptsEmitidas}
                    onChange={(e) => setForm({ ...form, ptsEmitidas: e.target.value })}
                    placeholder="Ex: 04"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    LÍDER DE SERVIÇO
                  </label>
                  <input
                    type="text"
                    value={form.liderServico}
                    onChange={(e) => setForm({ ...form, liderServico: e.target.value })}
                    placeholder="Nome do líder"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  SENIORES
                </label>
                <input
                  type="text"
                  value={form.seniores}
                  onChange={(e) => setForm({ ...form, seniores: e.target.value })}
                  placeholder="Nomes dos seniores escalados no turno"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <ShieldAlert className="w-5 h-5 text-amber-600" />
                <h2 className="font-bold text-slate-900">
                  2. Segurança Operacional e Meio Ambiente
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Vazamento de Frota na Pista
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, teveVazamento: !form.teveVazamento })
                      }
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        form.teveVazamento
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {form.teveVazamento ? 'SIM (Houve)' : 'NÃO (Sem vazamento)'}
                    </button>
                  </div>
                  {form.teveVazamento && (
                    <input
                      type="text"
                      value={form.detalheVazamento}
                      onChange={(e) =>
                        setForm({ ...form, detalheVazamento: e.target.value })
                      }
                      placeholder="Informe frota, posição/box e ação tomada..."
                      className="w-full px-3 py-1.5 text-xs bg-white border border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Uso de Mantas Absorventes
                    </span>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, usouMantas: !form.usouMantas })}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        form.usouMantas
                          ? 'bg-amber-500 text-emerald-950'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {form.usouMantas ? 'SIM (Utilizado)' : 'NÃO (Não utilizado)'}
                    </button>
                  </div>
                  {form.usouMantas && (
                    <input
                      type="text"
                      value={form.detalheMantas}
                      onChange={(e) =>
                        setForm({ ...form, detalheMantas: e.target.value })
                      }
                      placeholder="Quantidade de mantas e local de descarte..."
                      className="w-full px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  OCORRÊNCIA NO TURNO
                </label>
                <textarea
                  rows={3}
                  value={form.ocorrenciaTurno}
                  onChange={(e) =>
                    setForm({ ...form, ocorrenciaTurno: e.target.value })
                  }
                  placeholder="Descreva as ocorrências relevantes do turno (deixe em branco para texto padrão sem ocorrências)..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-6">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Truck className="w-5 h-5 text-emerald-700" />
                <h2 className="font-bold text-slate-900">
                  3. Status de Frotas e Observações
                </h2>
              </div>

              <FleetListManager
                title="Frotas Fora de Serviço"
                badgeColor="amber"
                items={form.frotasForaServico}
                onChange={(updated) =>
                  setForm({ ...form, frotasForaServico: updated })
                }
                quickReasons={[
                  'Imobilizado pela manutenção.',
                  'Em serviço externo.',
                  'Problema elétrico.',
                  'Vazamento hidráulico.',
                ]}
              />

              <hr className="border-slate-100" />

              <FleetListManager
                title="Observações — Frotas em Hibernação"
                badgeColor="sky"
                items={form.frotasHibernacao}
                onChange={(updated) =>
                  setForm({ ...form, frotasHibernacao: updated })
                }
                defaultReason="Em modo de hibernação."
                reasonPlaceholder="Em modo de hibernação."
              />

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Observações Adicionais (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={form.observacoesExtra}
                  onChange={(e) =>
                    setForm({ ...form, observacoesExtra: e.target.value })
                  }
                  placeholder="Outras observações pontuais para constar antes do encerramento..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </section>
          </div>

          <div className="lg:col-span-5">
            <div className="sticky top-22 bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Pré-visualização
                  </span>
                </div>

                <div className="inline-flex rounded-lg bg-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('whatsapp')}
                    className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                      previewMode === 'whatsapp'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('plain')}
                    className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                      previewMode === 'plain'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Texto Simples
                  </button>
                </div>
              </div>

              <div className="p-5 max-h-[65vh] overflow-y-auto">
                <pre className="whitespace-pre-wrap font-mono-report text-xs sm:text-[13px] leading-relaxed text-slate-100">
                  {formattedOutput}
                </pre>
              </div>

              <div className="p-4 bg-slate-950 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-md ${
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-400 hover:bg-amber-300 text-emerald-950'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-5 h-5" />
                      Relatório Copiado! Pronto para colar
                    </>
                  ) : (
                    <>
                      <Copy className="w-5 h-5" />
                      Copiar Relatório ({previewMode === 'whatsapp' ? 'WhatsApp' : 'Texto'})
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

      <PrintSheet form={form} />

      <HistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onLoadFull={(report) => setForm(report)}
        onLoadFleetsOnly={handleLoadFleetsOnly}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => {
          setIsAuthOpen(false);
          setPendingAction(null);
        }}
        onAuthenticated={() => {
          setIsGuest(false);
          if (pendingAction === 'history') {
            setIsHistoryOpen(true);
          } else if (pendingAction === 'save') {
            void executeSaveSupabase();
          }
          setPendingAction(null);
        }}
        onGuestAccess={(withSupabaseJwt) => {
          setIsGuest(true);
          if (!withSupabaseJwt) {
            setSavedToast('Acesso como convidado ativado (modo local).');
            setTimeout(() => setSavedToast(null), 3500);
          } else {
            setSavedToast('Acesso como convidado conectado via JWT!');
            setTimeout(() => setSavedToast(null), 3000);
          }
          setPendingAction(null);
        }}
      />
    </>
  );
}

export default App;

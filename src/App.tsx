import React, { useEffect, useState } from 'react';
import {
  ClipboardCheck,
  MessageCircle,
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
  AlertCircle,
  Loader2,
  FilePlus2,
  Pencil,
  X,
} from 'lucide-react';
import {
  ShiftReportDBRow,
  ShiftReportForm,
  UserProfile,
  UserProfileDBRow,
} from './types/report';
import {
  SHIFT_OPTIONS,
  detectCurrentShift,
  getTodayISO,
  formatDateBR,
  generateFormattedReport,
} from './utils/formatReport';
import { FleetListManager } from './components/FleetListManager';
import { HistoryModal } from './components/HistoryModal';
import { PrintSheet } from './components/PrintSheet';
import {
  UserProfileMenu,
  mapDBRowToProfile,
} from './components/UserProfileMenu';
import { AuthGate } from './components/AuthGate';

const INITIAL_FORM = (defaultLeader = '', defaultSeniores = ''): ShiftReportForm => ({
  periodo: detectCurrentShift(),
  dataTurno: getTodayISO(),
  seniores: defaultSeniores,
  ptsEmitidas: '0',
  teveVazamento: false,
  detalheVazamento: '',
  usouMantas: false,
  detalheMantas: '',
  ocorrenciaTurno: '',
  frotasForaServico: [],
  frotasHibernacao: [],
  observacoesExtra: '',
  liderServico: defaultLeader,
});

function getCallsignDefaults(profile: UserProfile | null): {
  liderServico: string;
  seniores: string;
  targetField: 'liderServico' | 'seniores';
} {
  const callsign = profile?.nomeGuerra.trim() || '';
  if (!callsign) {
    return { liderServico: '', seniores: '', targetField: 'liderServico' };
  }
  const role = (profile?.funcao || '').toLowerCase();
  const isSeniorRole =
    (role.includes('sênior') || role.includes('senior')) &&
    !role.includes('líder') &&
    !role.includes('lider');

  return isSeniorRole
    ? { liderServico: '', seniores: callsign, targetField: 'seniores' }
    : { liderServico: callsign, seniores: '', targetField: 'liderServico' };
}

interface FeedbackBanner {
  type: 'success' | 'error';
  message: string;
}

export function App() {
  const [form, setForm] = useState<ShiftReportForm>(() => INITIAL_FORM());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState<'whatsapp' | 'plain'>('whatsapp');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const formattedOutput = generateFormattedReport(form, previewMode);
  const isEditingExisting = Boolean(form.id);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  const applyCallsignToForm = (
    targetProfile: UserProfile | null,
    previousCallsign = ''
  ) => {
    const callsign = targetProfile?.nomeGuerra.trim() || '';
    if (!callsign) return;
    const { targetField } = getCallsignDefaults(targetProfile);

    setForm((prev) => {
      if (targetField === 'seniores') {
        if (!prev.seniores.trim() || prev.seniores.trim() === previousCallsign) {
          return { ...prev, seniores: callsign };
        }
        return prev;
      }
      if (!prev.liderServico.trim() || prev.liderServico.trim() === previousCallsign) {
        return { ...prev, liderServico: callsign };
      }
      return prev;
    });
  };

  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      try {
        const res = await fetch('/api/auth/me');
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          user?: UserProfileDBRow | null;
        };
        if (active && data.user) {
          const loaded = mapDBRowToProfile(data.user);
          setProfile(loaded);
          applyCallsignToForm(loaded);
        }
      } catch {
        // Silencioso caso a sessão ainda não exista
      } finally {
        if (active) setProfileLoading(false);
      }
    };
    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = (authenticatedProfile: UserProfile) => {
    setIsGuest(false);
    setProfile(authenticatedProfile);
    const defaults = getCallsignDefaults(authenticatedProfile);
    setForm(INITIAL_FORM(defaults.liderServico, defaults.seniores));
    setFeedback(null);
  };

  const handleContinueAsGuest = () => {
    setIsGuest(true);
    setProfile({
      nome: 'Convidado',
      sobrenome: '',
      nomeGuerra: '',
      email: '',
      funcao: 'Acesso Convidado',
      avatarUrl: '',
    });
    setForm(INITIAL_FORM());
    setFeedback(null);
  };

  const handleLogout = async () => {
    if (!isGuest) {
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch {
        // Limpa estado local mesmo em caso de queda de rede
      }
    }
    setIsHistoryOpen(false);
    setConfirmReset(false);
    setFeedback(null);
    setIsGuest(false);
    setProfile(null);
    setForm(INITIAL_FORM());
  };

  const handleProfileSaved = (updated: UserProfile) => {
    const previousCallsign = profile?.nomeGuerra.trim() || '';
    setProfile(updated);
    applyCallsignToForm(updated, previousCallsign);
    showFeedback('success', 'Perfil do usuário salvo no banco de dados!');
  };

  const handleApplyCallsignExplicitly = (targetProfile: UserProfile) => {
    const callsign = targetProfile.nomeGuerra.trim();
    if (!callsign) return;
    const { targetField } = getCallsignDefaults(targetProfile);
    setForm((prev) =>
      targetField === 'seniores'
        ? { ...prev, seniores: callsign }
        : { ...prev, liderServico: callsign }
    );
    showFeedback(
      'success',
      `Nome de guerra "${callsign}" aplicado em ${
        targetField === 'seniores' ? 'SENIORES' : 'LÍDER DE SERVIÇO'
      }.`
    );
  };

  const handleSendToWhatsApp = () => {
    const whatsappText = generateFormattedReport(form, 'whatsapp');
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

    const link = document.createElement('a');
    link.href = whatsappUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(whatsappText).catch(() => undefined);
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleOpenHistory = () => {
    if (isGuest) {
      showFeedback(
        'error',
        'Modo Convidado: faça login ou cadastro no avatar para acessar o histórico salvo no banco.'
      );
      return;
    }
    setIsHistoryOpen(true);
  };

  const handleSaveReport = async (forceCreateNew = false) => {
    if (isGuest) {
      showFeedback(
        'error',
        'Modo Convidado: envie direto para o WhatsApp ou imprima. Para salvar no Supabase, entre ou cadastre-se.'
      );
      return;
    }

    setSaving(true);
    setFeedback(null);

    const shouldUpdate = Boolean(form.id) && !forceCreateNew;
    const endpoint = shouldUpdate ? `/api/reports/${encodeURIComponent(form.id!)}` : '/api/reports';
    const method = shouldUpdate ? 'PUT' : 'POST';

    // Nunca envia id/numeroRegistro no POST para garantir criação de novo registro único
    const { id: _id, numeroRegistro: _num, ...cleanPayload } = form;

    try {
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanPayload),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        showFeedback(
          'error',
          'A rota /api/reports não retornou JSON. Verifique o Worker e os secrets no servidor.'
        );
        return;
      }

      const result = (await response.json().catch(() => ({}))) as {
        report?: ShiftReportDBRow;
        error?: string;
      };

      if (response.status === 401) {
        setProfile(null);
        return;
      }

      if (!response.ok) {
        showFeedback(
          'error',
          `Falha ao salvar no banco de dados: ${result.error || response.statusText}`
        );
        return;
      }

      const savedNum = result.report?.numero_registro;
      const numLabel = savedNum ? ` #${savedNum}` : '';

      if (shouldUpdate) {
        setForm((prev) => ({
          ...prev,
          id: result.report?.id ?? prev.id,
          numeroRegistro: result.report?.numero_registro ?? prev.numeroRegistro,
        }));
        showFeedback('success', `Registro${numLabel} atualizado no Supabase com sucesso!`);
      } else {
        // Mantém em modo de novo registro (id undefined) para que próximos salvamentos
        // criem novos registros sem nunca sobrescrever o registro recém-salvo.
        setForm((prev) => ({
          ...prev,
          id: undefined,
          numeroRegistro: undefined,
        }));
        showFeedback(
          'success',
          `Novo registro${numLabel} salvo no Supabase! Próximo salvamento criará outro registro.`
        );
      }
    } catch {
      showFeedback('error', 'Não foi possível conectar ao servidor para salvar o relatório.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetConfirm = () => {
    const defaults = getCallsignDefaults(profile);
    setForm({
      ...INITIAL_FORM(defaults.liderServico, defaults.seniores),
      frotasForaServico: [],
      frotasHibernacao: [],
    });
    setConfirmReset(false);
    showFeedback('success', 'Formulário limpo para um novo turno.');
  };

  const handleLoadFleetsOnly = (historical: ShiftReportForm) => {
    setForm((prev) => ({
      ...prev,
      id: undefined,
      numeroRegistro: undefined,
      frotasForaServico: historical.frotasForaServico.map((f) => ({
        ...f,
        id: crypto.randomUUID(),
      })),
      frotasHibernacao: historical.frotasHibernacao.map((f) => ({
        ...f,
        id: crypto.randomUUID(),
      })),
    }));
    showFeedback('success', 'Frotas importadas! Este formulário criará um novo registro ao salvar.');
  };

  const handleLoadAsNewBase = (historical: ShiftReportForm) => {
    setForm({
      ...historical,
      id: undefined,
      numeroRegistro: undefined,
      dataTurno: getTodayISO(),
      periodo: detectCurrentShift(),
      frotasForaServico: historical.frotasForaServico.map((f) => ({
        ...f,
        id: crypto.randomUUID(),
      })),
      frotasHibernacao: historical.frotasHibernacao.map((f) => ({
        ...f,
        id: crypto.randomUUID(),
      })),
    });
    showFeedback('success', 'Dados carregados como base para um novo registro.');
  };

  const handleExitEditMode = () => {
    setForm((prev) => ({
      ...prev,
      id: undefined,
      numeroRegistro: undefined,
    }));
    showFeedback('success', 'Modo de novo registro ativado. Ao salvar será criado um novo item.');
  };

  if (profileLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-700" />
          <span className="text-sm font-medium">Verificando sessão...</span>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <AuthGate
        onAuthenticated={handleAuthenticated}
        onContinueAsGuest={handleContinueAsGuest}
      />
    );
  }

  return (
    <>
      <div className="min-h-screen flex flex-col no-print">
        <header className="bg-emerald-950 text-white border-b border-emerald-800 sticky top-0 z-30 shadow-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-emerald-950 flex items-center justify-center font-bold shadow-xs shrink-0">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg font-bold tracking-tight leading-tight truncate">
                  Livro de Ocorrência Digital
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
                onClick={() => void handleSaveReport(false)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-emerald-950 rounded-lg transition shadow-xs cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {saving
                    ? 'Salvando...'
                    : isEditingExisting
                      ? 'Atualizar Registro'
                      : 'Concluir'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium bg-emerald-900 hover:bg-emerald-800 text-white border border-emerald-700 rounded-lg transition cursor-pointer"
                title="Imprimir ou Salvar PDF"
              >
                <Printer className="w-4 h-4" />
              </button>

              {confirmReset ? (
                <div className="flex items-center gap-1 bg-red-950/90 border border-red-700 rounded-lg px-2 py-1">
                  <button
                    type="button"
                    onClick={handleResetConfirm}
                    className="text-xs font-bold text-white bg-red-600 hover:bg-red-500 px-2 py-1 rounded cursor-pointer"
                  >
                    Limpar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-xs text-slate-200 hover:text-white px-1.5 py-1 cursor-pointer"
                    title="Cancelar limpeza"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium bg-emerald-900 hover:bg-red-900/80 text-emerald-200 hover:text-white border border-emerald-700 rounded-lg transition cursor-pointer"
                  title="Limpar formulário"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}

              <div className="pl-1 border-l border-emerald-800">
                <UserProfileMenu
                  profile={profile}
                  loading={profileLoading}
                  isGuest={isGuest}
                  onProfileSaved={handleProfileSaved}
                  onApplyCallsignToShift={handleApplyCallsignExplicitly}
                  onSwitchToAuth={() => void handleLogout()}
                  onLogout={handleLogout}
                  onError={(msg) => showFeedback('error', msg)}
                />
              </div>
            </div>
          </div>
        </header>

        {feedback && (
          <div
            className={`text-xs sm:text-sm font-medium py-2.5 px-4 text-center flex items-center justify-center gap-2 shadow-sm ${
              feedback.type === 'error'
                ? 'bg-red-700 text-white'
                : 'bg-emerald-700 text-white'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-200 shrink-0" />
            ) : (
              <CloudCheck className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="ml-2 p-0.5 rounded hover:bg-black/15 cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isEditingExisting && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-950">
              <div className="flex items-center gap-2 font-medium">
                <Pencil className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Editando registro existente{' '}
                  {form.numeroRegistro ? `#${form.numeroRegistro}` : ''} (
                  {formatDateBR(form.dataTurno)} — {form.periodo})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveReport(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition cursor-pointer disabled:opacity-60"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Salvar como Novo Registro
                </button>
                <button
                  type="button"
                  onClick={handleExitEditMode}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold rounded-lg transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Sair da Edição
                </button>
              </div>
            </div>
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
                        onClick={() =>
                          setForm((prev) => ({ ...prev, periodo: opt.value }))
                        }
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
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, periodo: e.target.value }))
                  }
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
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, dataTurno: e.target.value }))
                    }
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
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, ptsEmitidas: e.target.value }))
                    }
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
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, liderServico: e.target.value }))
                    }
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
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, seniores: e.target.value }))
                  }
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
                        setForm((prev) => ({
                          ...prev,
                          teveVazamento: !prev.teveVazamento,
                        }))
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
                        setForm((prev) => ({
                          ...prev,
                          detalheVazamento: e.target.value,
                        }))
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
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          usouMantas: !prev.usouMantas,
                        }))
                      }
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
                        setForm((prev) => ({
                          ...prev,
                          detalheMantas: e.target.value,
                        }))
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
                    setForm((prev) => ({ ...prev, ocorrenciaTurno: e.target.value }))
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
                  setForm((prev) => ({ ...prev, frotasForaServico: updated }))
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
                  setForm((prev) => ({ ...prev, frotasHibernacao: updated }))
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
                    setForm((prev) => ({ ...prev, observacoesExtra: e.target.value }))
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
                  onClick={() => void handleSendToWhatsApp()}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-md ${
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-400 hover:bg-amber-300 text-emerald-950'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-5 h-5" />
                      Convertido e aberto no WhatsApp!
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-5 h-5" />
                      Enviar Relatório no WhatsApp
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
        onLoadFull={(report) => {
          setForm(report);
          showFeedback(
            'success',
            `Registro ${report.numeroRegistro ? `#${report.numeroRegistro} ` : ''}carregado para edição.`
          );
        }}
        onLoadAsNew={handleLoadAsNewBase}
        onLoadFleetsOnly={handleLoadFleetsOnly}
      />
    </>
  );
}

export default App;

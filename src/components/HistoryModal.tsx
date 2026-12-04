import React, { useEffect, useState } from 'react';
import {
  X,
  Search,
  Trash2,
  FileDown,
  Truck,
  Loader2,
  Calendar,
  User,
  RefreshCw,
} from 'lucide-react';
import { ShiftReportDBRow, ShiftReportForm } from '../types/report';
import { formatDateBR } from '../utils/formatReport';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadFull: (report: ShiftReportForm) => void;
  onLoadFleetsOnly: (report: ShiftReportForm) => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  onLoadFull,
  onLoadFleetsOnly,
}) => {
  const [reports, setReports] = useState<ShiftReportDBRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchReports = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/reports');
      const result = (await response.json().catch(() => ({}))) as {
        reports?: ShiftReportDBRow[];
        error?: string;
      };

      if (!response.ok) {
        setErrorMsg(result.error || 'Erro ao buscar histórico no servidor.');
      } else {
        setReports(Array.isArray(result.reports) ? result.reports : []);
      }
    } catch {
      setErrorMsg('Não foi possível conectar ao servidor para listar os turnos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void fetchReports();
    }
  }, [isOpen]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Deseja excluir permanentemente este relatório do banco de dados?')) {
      return;
    }

    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        alert(`Erro ao excluir: ${result.error || response.statusText}`);
        return;
      }

      setReports((prev) => prev.filter((r) => r.id !== id));
    } catch {
      alert('Falha de rede ao excluir o relatório.');
    }
  };

  const mapRowToForm = (row: ShiftReportDBRow): ShiftReportForm => ({
    id: row.id,
    periodo: row.periodo,
    dataTurno: row.data_turno,
    seniores: row.seniores || '',
    ptsEmitidas: row.pts_emitidas || '0',
    teveVazamento: row.teve_vazamento,
    detalheVazamento: row.detalhe_vazamento || '',
    usouMantas: row.usou_mantas,
    detalheMantas: row.detalhe_mantas || '',
    ocorrenciaTurno: row.ocorrencia_turno || '',
    frotasForaServico: Array.isArray(row.frotas_fora_servico)
      ? row.frotas_fora_servico
      : [],
    frotasHibernacao: Array.isArray(row.frotas_hibernacao)
      ? row.frotas_hibernacao
      : [],
    observacoesExtra: row.observacoes_extra || '',
    liderServico: row.lider_servico || '',
  });

  if (!isOpen) return null;

  const filtered = reports.filter((r) => {
    const q = searchTerm.toLowerCase();
    return (
      r.periodo.toLowerCase().includes(q) ||
      formatDateBR(r.data_turno).includes(q) ||
      (r.lider_servico || '').toLowerCase().includes(q) ||
      (r.seniores || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Histórico de Turnos (Supabase)
            </h2>
            <p className="text-xs text-slate-500">
              Carregue um relatório completo ou importe apenas o status das frotas para passagem de turno.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchReports()}
              className="p-2 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              title="Atualizar lista"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrar por data, período, líder de serviço ou sênior..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-700 mb-2" />
              <span className="text-sm">Sincronizando relatórios via servidor...</span>
            </div>
          ) : errorMsg ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {errorMsg}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              Nenhum relatório encontrado no banco de dados.
            </div>
          ) : (
            filtered.map((row) => (
              <div
                key={row.id}
                className="border border-slate-200 rounded-xl p-4 hover:border-emerald-400 transition bg-white shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-md bg-emerald-900 text-white">
                        <Calendar className="w-3 h-3" />
                        {formatDateBR(row.data_turno)}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md">
                        {row.periodo}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        Líder: <strong>{row.lider_servico || 'Não informado'}</strong>
                      </span>
                      <span>
                        Fora de serviço:{' '}
                        <strong>{row.frotas_fora_servico?.length || 0}</strong>
                      </span>
                      <span>
                        Hibernação:{' '}
                        <strong>{row.frotas_hibernacao?.length || 0}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadFleetsOnly(mapRowToForm(row));
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg transition cursor-pointer"
                      title="Mantém data/turno atuais e importa apenas a lista de frotas"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Só Frotas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadFull(mapRowToForm(row));
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Abrir Tudo
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(row.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                      title="Excluir registro"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

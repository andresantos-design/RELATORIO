import { ShiftReportForm } from '../types/report';

export interface ShiftOption {
  label: string;
  hours: string;
  value: string;
}

export const SHIFT_OPTIONS: ShiftOption[] = [
  {
    label: 'MANHÃ',
    hours: '06:00 às 15:00',
    value: 'MANHÃ (06:00 às 15:00)',
  },
  {
    label: 'TARDE',
    hours: '15:00 às 00:00',
    value: 'TARDE (15:00 às 00:00)',
  },
  {
    label: 'MADRUGADA',
    hours: '21:00 às 06:00',
    value: 'MADRUGADA (21:00 às 06:00)',
  },
];

export function detectCurrentShift(): string {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 15) {
    return SHIFT_OPTIONS[0].value;
  }
  if (hour >= 15 && hour < 21) {
    return SHIFT_OPTIONS[1].value;
  }
  return SHIFT_OPTIONS[2].value;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export function generateFormattedReport(
  form: ShiftReportForm,
  mode: 'whatsapp' | 'plain'
): string {
  const b = (text: string) => (mode === 'whatsapp' ? `*${text}*` : text);

  const dataFormatada = formatDateBR(form.dataTurno) || 'Não informada';
  const seniores = form.seniores.trim() || 'Não informado';
  const pts = form.ptsEmitidas.trim() || '0';
  const lider = form.liderServico.trim() || 'Não informado';

  const vazamentoTexto = form.teveVazamento
    ? `SIM${form.detalheVazamento.trim() ? ` — ${form.detalheVazamento.trim()}` : ''}`
    : 'NÃO (Sem vazamento)';

  const mantasTexto = form.usouMantas
    ? `SIM${form.detalheMantas.trim() ? ` — ${form.detalheMantas.trim()}` : ''}`
    : 'NÃO (Não utilizado)';

  const ocorrenciaTexto =
    form.ocorrenciaTurno.trim() || 'Sem ocorrências registradas no turno.';

  const foraServicoLines =
    form.frotasForaServico.length > 0
      ? form.frotasForaServico
          .map((item) => `- ${b(item.prefixo)}: ${item.motivo}`)
          .join('\n')
      : '- Nenhuma frota fora de serviço.';

  const hibernacaoLines =
    form.frotasHibernacao.length > 0
      ? form.frotasHibernacao
          .map((item) => `- ${b(item.prefixo)}: ${item.motivo}`)
          .join('\n')
      : '- Nenhuma frota em hibernação.';

  const lines: string[] = [
    b('LIVRO DE OCORRÊNCIA DIGITAL — RELATÓRIO DE TURNO'),
    '',
    `${b('PERÍODO:')} ${form.periodo || 'Não informado'}`,
    `${b('DATA:')} ${dataFormatada}`,
    `${b('SENIORES:')} ${seniores}`,
    `${b("PT'S EMITIDAS:")} ${pts}`,
    '',
    `${b('VAZAMENTO DE FROTA NA PISTA:')} ${vazamentoTexto}`,
    `${b('USO DE MANTAS ABSORVENTES:')} ${mantasTexto}`,
    '',
    b('OCORRÊNCIA NO TURNO:'),
    ocorrenciaTexto,
    '',
    b('FROTAS FORA DE SERVIÇO:'),
    foraServicoLines,
    '',
    b('OBSERVAÇÕES — FROTAS EM HIBERNAÇÃO:'),
    hibernacaoLines,
  ];

  if (form.observacoesExtra.trim()) {
    lines.push('', b('OBSERVAÇÕES ADICIONAIS:'), form.observacoesExtra.trim());
  }

  lines.push('', `${b('LÍDER DE SERVIÇO:')} ${lider}`);

  return lines.join('\n');
}

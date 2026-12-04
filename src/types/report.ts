export interface FleetItem {
  id: string;
  prefixo: string;
  motivo: string;
}

export interface ShiftReportForm {
  id?: string;
  numeroRegistro?: number;
  periodo: string;
  dataTurno: string;
  seniores: string;
  ptsEmitidas: string;
  teveVazamento: boolean;
  detalheVazamento: string;
  usouMantas: boolean;
  detalheMantas: string;
  ocorrenciaTurno: string;
  frotasForaServico: FleetItem[];
  frotasHibernacao: FleetItem[];
  observacoesExtra: string;
  liderServico: string;
}

export interface ShiftReportDBRow {
  id: string;
  numero_registro?: number;
  created_at: string;
  updated_at: string;
  periodo: string;
  data_turno: string;
  seniores: string;
  pts_emitidas: string;
  teve_vazamento: boolean;
  detalhe_vazamento: string;
  usou_mantas: boolean;
  detalhe_mantas: string;
  ocorrencia_turno: string;
  frotas_fora_servico: FleetItem[];
  frotas_hibernacao: FleetItem[];
  observacoes_extra: string;
  lider_servico: string;
}

export interface UserProfile {
  id?: string;
  nome: string;
  sobrenome: string;
  nomeGuerra: string;
  email: string;
  funcao: string;
  avatarUrl: string;
}

export interface UserProfileDBRow {
  id: string;
  created_at: string;
  updated_at: string;
  nome: string;
  sobrenome: string;
  nome_guerra: string;
  email: string;
  funcao: string;
  avatar_url: string;
}

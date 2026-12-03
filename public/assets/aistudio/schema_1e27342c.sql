-- Criação da tabela de relatórios de turno
create table if not exists public.shift_reports (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  periodo text not null,
  data_turno date not null,
  seniores text not null default '',
  pts_emitidas text not null default '0',
  
  teve_vazamento boolean not null default false,
  detalhe_vazamento text default '',
  
  usou_mantas boolean not null default false,
  detalhe_mantas text default '',
  
  ocorrencia_turno text default '',
  
  frotas_fora_servico jsonb not null default '[]'::jsonb,
  frotas_hibernacao jsonb not null default '[]'::jsonb,
  
  observacoes_extra text default '',
  lider_servico text not null default ''
);

-- Índices para consultas rápidas por data e criação
create index if not exists idx_shift_reports_data_turno on public.shift_reports(data_turno desc);
create index if not exists idx_shift_reports_created_at on public.shift_reports(created_at desc);

-- Habilitar Row Level Security (RLS)
alter table public.shift_reports enable row level security;

-- Política de acesso (Permite leitura/escrita para usuários autenticados ou chave anon do app)
create policy "Permitir acesso completo aos relatorios"
  on public.shift_reports
  for all
  using (true)
  with check (true);

-- Tabela de relatórios de turno para acesso exclusivo via servidor (sb_secret_ / service_role)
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

create index if not exists idx_shift_reports_data_turno on public.shift_reports(data_turno desc);
create index if not exists idx_shift_reports_created_at on public.shift_reports(created_at desc);

-- Garante permissões explícitas para a chave de servidor (sb_secret_ / service_role)
grant usage on schema public to service_role;
grant all on table public.shift_reports to service_role;

-- Habilita RLS sem políticas públicas: bloqueia acessos diretos via navegador/anon.
-- O servidor backend usando sb_secret_... / service_role ignora RLS com segurança no servidor.
alter table public.shift_reports enable row level security;

drop policy if exists "Permitir acesso completo aos relatorios" on public.shift_reports;
drop policy if exists "Acesso autenticado via JWT" on public.shift_reports;

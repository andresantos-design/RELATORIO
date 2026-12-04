-- Criação da tabela de relatórios de turno com autenticação via JWT (Supabase Auth)
create table if not exists public.shift_reports (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  user_id uuid references auth.users(id) default auth.uid(),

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

-- Caso a tabela já exista sem a coluna user_id, adiciona vinculação ao JWT (auth.uid())
alter table public.shift_reports
  add column if not exists user_id uuid references auth.users(id) default auth.uid();

-- Índices para consultas rápidas por data e criação
create index if not exists idx_shift_reports_data_turno on public.shift_reports(data_turno desc);
create index if not exists idx_shift_reports_created_at on public.shift_reports(created_at desc);

-- Habilitar Row Level Security (RLS) exigindo JWT válido do Supabase Auth
alter table public.shift_reports enable row level security;

-- Permissões de tabela para usuários autenticados via JWT
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.shift_reports to authenticated;

-- Remove políticas antigas abertas, se existirem
drop policy if exists "Permitir acesso completo aos relatorios" on public.shift_reports;
drop policy if exists "Acesso autenticado via JWT" on public.shift_reports;

-- Política única baseada exclusivamente no JWT verificado (auth.uid() presente no token)
create policy "Acesso autenticado via JWT"
  on public.shift_reports
  for all
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

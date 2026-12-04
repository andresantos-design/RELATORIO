# Livro de Ocorrência Digital — Relatório de Turno

Aplicação web em React + TypeScript + Vite + Tailwind CSS integrada ao **Supabase (Auth JWT + PostgreSQL RLS)** e pronta para deploy no **Cloudflare Workers** ou **Cloudflare Pages**.

## Turnos Configurados
- **MANHÃ (06:00 às 15:00)**
- **TARDE (15:00 às 00:00)**
- **MADRUGADA (21:00 às 06:00)**

## Como Configurar (Supabase + JWT)
1. Execute o script `supabase/schema.sql` no SQL Editor do seu projeto Supabase (ele habilita RLS exigindo token JWT válido via `auth.uid()`).
2. No painel do Supabase, acesse **Authentication > Providers** e mantenha o provedor **Email** habilitado.
3. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Instale as dependências e rode localmente:
   ```bash
   npm install
   npm run dev
   ```

## Deploy no Cloudflare Workers (via Git / Workers Builds)
O projeto já inclui o arquivo `wrangler.jsonc` configurado com `assets.directory: "./dist"` e `not_found_handling: "single-page-application"`.
- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Variáveis de ambiente (Build variables):** `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`

## Deploy no Cloudflare Pages (alternativa)
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables:** `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`

# Livro de Ocorrência Digital — Relatório de Turno

Aplicação full-stack (React + Vite + Express) integrada ao **Supabase** via conexão exclusiva no servidor usando chave secreta (`sb_secret_...` / `service_role`).

## Turnos Configurados
- **MANHÃ (06:00 às 15:00)**
- **TARDE (15:00 às 00:00)**
- **MADRUGADA (21:00 às 06:00)**

## Como Configurar (Supabase Server-Side)
1. Execute o script `supabase/schema.sql` no SQL Editor do seu projeto Supabase (ele habilita RLS bloqueando acesso direto do navegador).
2. No painel do Supabase em **Project Settings > API Keys**, obtenha a URL do projeto e a chave secreta do servidor (`sb_secret_...` ou `service_role`).
3. Configure as variáveis **no servidor** (Secrets ou `.env` local, nunca com prefixo `VITE_`):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Instale e execute localmente:
   ```bash
   npm install
   npm run dev
   ```
5. Para produção:
   ```bash
   npm run build
   npm start
   ```

# Livro de Ocorrência Digital — Relatório de Turno

Aplicação web em React + TypeScript + Vite + Tailwind CSS integrada ao **Supabase** e pronta para deploy no **Cloudflare Pages**.

## Turnos Configurados
- **MANHÃ (06:00 às 15:00)**
- **TARDE (15:00 às 00:00)**
- **MADRUGADA (21:00 às 06:00)**

## Como Configurar
1. Execute o script `supabase/schema.sql` no SQL Editor do seu projeto Supabase.
2. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Instale as dependências e rode localmente:
   ```bash
   npm install
   npm run dev
   ```
4. Para publicar no **Cloudflare Pages**, conecte este repositório GitHub, use `npm run build` como Build command, `dist` como Build output directory e adicione as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

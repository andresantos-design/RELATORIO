import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

interface FleetItemInput {
  id: string;
  prefixo: string;
  motivo: string;
}

interface ParsedReportPayload {
  periodo: string;
  data_turno: string;
  seniores: string;
  pts_emitidas: string;
  teve_vazamento: boolean;
  detalhe_vazamento: string;
  usou_mantas: boolean;
  detalhe_mantas: string;
  ocorrencia_turno: string;
  frotas_fora_servico: FleetItemInput[];
  frotas_hibernacao: FleetItemInput[];
  observacoes_extra: string;
  lider_servico: string;
  updated_at: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function cleanEnvValue(val: string | undefined): string {
  return (val || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

function getKeyFormat(
  key: string
): 'sb_secret' | 'sb_publishable' | 'jwt' | 'empty' | 'unknown' {
  if (!key) return 'empty';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  if (key.startsWith('eyJ')) return 'jwt';
  return 'unknown';
}

function getSupabaseAdmin(): SupabaseClient | null {
  const url = cleanEnvValue(process.env.SUPABASE_URL);
  const serviceKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!url || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function asBoundedString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeFleetList(input: unknown): FleetItemInput[] | null {
  if (!Array.isArray(input) || input.length > 100) {
    return null;
  }

  const sanitized: FleetItemInput[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') {
      return null;
    }
    const record = item as Record<string, unknown>;
    const id = asBoundedString(record.id, 64);
    const prefixo = asBoundedString(record.prefixo, 64);
    const motivo = asBoundedString(record.motivo, 500);
    if (!id || !prefixo || !motivo) {
      return null;
    }
    sanitized.push({ id, prefixo, motivo });
  }
  return sanitized;
}

function parseReportPayload(body: unknown): ParsedReportPayload | null {
  if (!body || typeof body !== 'object') {
    return null;
  }

  const b = body as Record<string, unknown>;
  const periodo = asBoundedString(b.periodo, 120);
  const dataTurno = asBoundedString(b.dataTurno, 10);
  if (!periodo || !DATE_ISO_REGEX.test(dataTurno)) {
    return null;
  }

  const frotasFora = sanitizeFleetList(b.frotasForaServico);
  const frotasHib = sanitizeFleetList(b.frotasHibernacao);
  if (!frotasFora || !frotasHib) {
    return null;
  }

  return {
    periodo,
    data_turno: dataTurno,
    seniores: asBoundedString(b.seniores, 500),
    pts_emitidas: asBoundedString(b.ptsEmitidas, 32) || '0',
    teve_vazamento: Boolean(b.teveVazamento),
    detalhe_vazamento: asBoundedString(b.detalheVazamento, 1000),
    usou_mantas: Boolean(b.usouMantas),
    detalhe_mantas: asBoundedString(b.detalheMantas, 1000),
    ocorrencia_turno: asBoundedString(b.ocorrenciaTurno, 4000),
    frotas_fora_servico: frotasFora,
    frotas_hibernacao: frotasHib,
    observacoes_extra: asBoundedString(b.observacoesExtra, 2000),
    lider_servico: asBoundedString(b.liderServico, 200),
    updated_at: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const url = cleanEnvValue(process.env.SUPABASE_URL);
    const serviceKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
    const keyFormat = getKeyFormat(serviceKey);

    let urlHost = '';
    try {
      urlHost = url ? new URL(url).host : '';
    } catch {
      urlHost = 'invalid-url';
    }

    res.json({
      configured: Boolean(url && serviceKey),
      urlHost,
      keyFormat,
      keyLength: serviceKey.length,
    });
  });

  app.get('/api/reports', async (_req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({
        error:
          'Conexão Supabase não configurada no servidor. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.',
      });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('shift_reports')
      .select('*')
      .order('data_turno', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ reports: data ?? [] });
  });

  app.post('/api/reports', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({
        error:
          'Conexão Supabase não configurada no servidor. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.',
      });
      return;
    }

    const payload = parseReportPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'Dados do relatório inválidos.' });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('shift_reports')
      .insert(payload)
      .select()
      .single();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.status(201).json({ report: data });
  });

  app.put('/api/reports/:id', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({
        error:
          'Conexão Supabase não configurada no servidor. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.',
      });
      return;
    }

    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'ID de relatório inválido.' });
      return;
    }

    const payload = parseReportPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'Dados do relatório inválidos.' });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('shift_reports')
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    if (!data) {
      res.status(404).json({ error: 'Relatório não encontrado.' });
      return;
    }

    res.json({ report: data });
  });

  app.delete('/api/reports/:id', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({
        error:
          'Conexão Supabase não configurada no servidor. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.',
      });
      return;
    }

    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'ID de relatório inválido.' });
      return;
    }

    const { error } = await supabaseAdmin
      .from('shift_reports')
      .delete()
      .eq('id', id);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ deleted: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

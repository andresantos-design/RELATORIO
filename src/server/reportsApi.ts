import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface ServerEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export interface FleetItemInput {
  id: string;
  prefixo: string;
  motivo: string;
}

export interface ParsedReportPayload {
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

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function cleanEnvValue(val: string | undefined): string {
  return (val || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

export function getKeyFormat(
  key: string
): 'sb_secret' | 'sb_publishable' | 'jwt' | 'empty' | 'unknown' {
  if (!key) return 'empty';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  if (key.startsWith('eyJ')) return 'jwt';
  return 'unknown';
}

function getSupabaseAdminResult(env: ServerEnv):
  | { client: SupabaseClient }
  | { errorResult: ApiResult } {
  const url = cleanEnvValue(env.SUPABASE_URL);
  const serviceKey = cleanEnvValue(env.SUPABASE_SERVICE_ROLE_KEY);

  if (!url || !serviceKey) {
    return {
      errorResult: {
        status: 503,
        body: {
          error:
            'Conexão Supabase não configurada no servidor. Defina os secrets SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.',
        },
      },
    };
  }

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      throw new Error('Invalid protocol');
    }
  } catch {
    return {
      errorResult: {
        status: 500,
        body: { error: 'A variável SUPABASE_URL configurada no servidor é inválida.' },
      },
    };
  }

  if (getKeyFormat(serviceKey) === 'sb_publishable') {
    return {
      errorResult: {
        status: 500,
        body: {
          error:
            'SUPABASE_SERVICE_ROLE_KEY está usando uma chave publishable (sb_publishable_). Configure a chave secreta do servidor (sb_secret_...).',
        },
      },
    };
  }

  return {
    client: createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }),
  };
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

export function parseReportPayload(body: unknown): ParsedReportPayload | null {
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

export function handleHealth(env: ServerEnv): ApiResult {
  const url = cleanEnvValue(env.SUPABASE_URL);
  const serviceKey = cleanEnvValue(env.SUPABASE_SERVICE_ROLE_KEY);
  const keyFormat = getKeyFormat(serviceKey);

  let urlHost = '';
  try {
    urlHost = url ? new URL(url).host : '';
  } catch {
    urlHost = 'invalid-url';
  }

  return {
    status: 200,
    body: {
      configured: Boolean(url && serviceKey && keyFormat !== 'sb_publishable'),
      urlHost,
      keyFormat,
      keyLength: serviceKey.length,
    },
  };
}

export async function handleListReports(env: ServerEnv): Promise<ApiResult> {
  const admin = getSupabaseAdminResult(env);
  if ('errorResult' in admin) return admin.errorResult;

  const { data, error } = await admin.client
    .from('shift_reports')
    .select('*')
    .order('data_turno', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return { status: 500, body: { error: error.message } };
  }

  return { status: 200, body: { reports: data ?? [] } };
}

export async function handleCreateReport(
  env: ServerEnv,
  rawBody: unknown
): Promise<ApiResult> {
  const admin = getSupabaseAdminResult(env);
  if ('errorResult' in admin) return admin.errorResult;

  const payload = parseReportPayload(rawBody);
  if (!payload) {
    return { status: 400, body: { error: 'Dados do relatório inválidos.' } };
  }

  const { data, error } = await admin.client
    .from('shift_reports')
    .insert(payload)
    .select()
    .single();

  if (error) {
    return { status: 500, body: { error: error.message } };
  }

  return { status: 201, body: { report: data } };
}

export async function handleUpdateReport(
  env: ServerEnv,
  id: string,
  rawBody: unknown
): Promise<ApiResult> {
  const admin = getSupabaseAdminResult(env);
  if ('errorResult' in admin) return admin.errorResult;

  if (!UUID_REGEX.test(id)) {
    return { status: 400, body: { error: 'ID de relatório inválido.' } };
  }

  const payload = parseReportPayload(rawBody);
  if (!payload) {
    return { status: 400, body: { error: 'Dados do relatório inválidos.' } };
  }

  const { data, error } = await admin.client
    .from('shift_reports')
    .update(payload)
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) {
    return { status: 500, body: { error: error.message } };
  }

  if (!data) {
    return { status: 404, body: { error: 'Relatório não encontrado.' } };
  }

  return { status: 200, body: { report: data } };
}

export async function handleDeleteReport(
  env: ServerEnv,
  id: string
): Promise<ApiResult> {
  const admin = getSupabaseAdminResult(env);
  if ('errorResult' in admin) return admin.errorResult;

  if (!UUID_REGEX.test(id)) {
    return { status: 400, body: { error: 'ID de relatório inválido.' } };
  }

  const { data, error } = await admin.client
    .from('shift_reports')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    return { status: 500, body: { error: error.message } };
  }

  if (!data) {
    return { status: 404, body: { error: 'Relatório não encontrado.' } };
  }

  return { status: 200, body: { deleted: true, id: data.id } };
}

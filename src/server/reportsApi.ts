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

export interface ParsedProfilePayload {
  nome: string;
  sobrenome: string;
  nome_guerra: string;
  email: string;
  funcao: string;
  avatar_url: string;
  updated_at: string;
}

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AVATAR_BUCKET = 'avatars';
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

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

function parseProfilePayload(
  body: unknown
): { payload: ParsedProfilePayload; id?: string } | { error: string } {
  if (!body || typeof body !== 'object') {
    return { error: 'Dados de perfil inválidos.' };
  }

  const b = body as Record<string, unknown>;
  const idRaw = asBoundedString(b.id, 64);
  if (idRaw && !UUID_REGEX.test(idRaw)) {
    return { error: 'ID de perfil inválido.' };
  }

  const nome = asBoundedString(b.nome, 100);
  const sobrenome = asBoundedString(b.sobrenome, 120);
  const nomeGuerra = asBoundedString(b.nomeGuerra, 80);
  const email = asBoundedString(b.email, 180);
  const funcao = asBoundedString(b.funcao, 120);
  const avatarUrl = asBoundedString(b.avatarUrl, 1000);

  if (!nome && !nomeGuerra) {
    return { error: 'Informe pelo menos o nome ou o nome de guerra do usuário.' };
  }

  if (email && !EMAIL_REGEX.test(email)) {
    return { error: 'E-mail informado é inválido.' };
  }

  if (avatarUrl) {
    const lower = avatarUrl.toLowerCase();
    if (lower.startsWith('data:') || lower.includes(';base64,')) {
      return {
        error:
          'Imagens em Base64 não são permitidas. Envie a foto como arquivo para armazenamento no Supabase Storage.',
      };
    }
    try {
      const parsed = new URL(avatarUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { error: 'URL do avatar deve usar protocolo HTTPS ou HTTP.' };
      }
    } catch {
      return { error: 'URL da foto de perfil é inválida.' };
    }
  }

  return {
    id: idRaw || undefined,
    payload: {
      nome,
      sobrenome,
      nome_guerra: nomeGuerra,
      email,
      funcao,
      avatar_url: avatarUrl,
      updated_at: new Date().toISOString(),
    },
  };
}

function detectImageType(
  contentTypeHeader: string,
  bytes: Uint8Array
): { mime: string; ext: string } | null {
  const normalized = contentTypeHeader.split(';')[0].trim().toLowerCase();

  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    (normalized === 'image/jpeg' || normalized === 'image/jpg' || !normalized)
  ) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    (normalized === 'image/png' || !normalized)
  ) {
    return { mime: 'image/png', ext: 'png' };
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50 &&
    (normalized === 'image/webp' || !normalized)
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  return null;
}

function extractBucketFileName(avatarUrl: string): string | null {
  if (!avatarUrl) return null;
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return null;
  const filePath = avatarUrl.slice(idx + marker.length).split('?')[0].trim();
  if (!filePath || filePath.includes('..') || filePath.includes('/')) {
    return null;
  }
  return filePath;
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

export async function handleGetProfile(env: ServerEnv): Promise<ApiResult> {
  const admin = getSupabaseAdminResult(env);
  if ('errorResult' in admin) return admin.errorResult;

  const { data, error } = await admin.client
    .from('user_profiles')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (error.message.includes('user_profiles')) {
      return {
        status: 500,
        body: {
          error:
            'Tabela user_profiles não encontrada. Execute o script supabase/schema.sql atualizado no Supabase.',
        },
      };
    }
    return { status: 500, body: { error: error.message } };
  }

  return { status: 200, body: { profile: data ?? null } };
}

export async function handleSaveProfile(
  env: ServerEnv,
  rawBody: unknown
): Promise<ApiResult> {
  const admin = getSupabaseAdminResult(env);
  if ('errorResult' in admin) return admin.errorResult;

  const parsed = parseProfilePayload(rawBody);
  if ('error' in parsed) {
    return { status: 400, body: { error: parsed.error } };
  }

  let targetId = parsed.id;
  if (!targetId) {
    const { data: existing } = await admin.client
      .from('user_profiles')
      .select('id')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing?.id) {
      targetId = String(existing.id);
    }
  }

  if (targetId) {
    const { data, error } = await admin.client
      .from('user_profiles')
      .update(parsed.payload)
      .eq('id', targetId)
      .select()
      .maybeSingle();

    if (error) {
      return { status: 500, body: { error: error.message } };
    }
    if (data) {
      return { status: 200, body: { profile: data } };
    }
  }

  const { data, error } = await admin.client
    .from('user_profiles')
    .insert(parsed.payload)
    .select()
    .single();

  if (error) {
    return { status: 500, body: { error: error.message } };
  }

  return { status: 201, body: { profile: data } };
}

export async function handleUploadAvatar(
  env: ServerEnv,
  contentType: string,
  bytes: Uint8Array,
  previousAvatarUrl = ''
): Promise<ApiResult> {
  const admin = getSupabaseAdminResult(env);
  if ('errorResult' in admin) return admin.errorResult;

  if (!bytes || bytes.length === 0) {
    return { status: 400, body: { error: 'Arquivo de imagem vazio.' } };
  }

  if (bytes.length > MAX_AVATAR_BYTES) {
    return {
      status: 413,
      body: { error: 'A foto de perfil deve ter no máximo 2 MB.' },
    };
  }

  const imageType = detectImageType(contentType, bytes);
  if (!imageType) {
    return {
      status: 400,
      body: { error: 'Formato inválido. Envie apenas JPEG, PNG ou WebP.' },
    };
  }

  // Garante existência do bucket público no Supabase Storage
  const { error: bucketCheckError } = await admin.client.storage.getBucket(AVATAR_BUCKET);
  if (bucketCheckError) {
    const { error: createBucketError } = await admin.client.storage.createBucket(
      AVATAR_BUCKET,
      {
        public: true,
        fileSizeLimit: MAX_AVATAR_BYTES,
        allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      }
    );
    if (
      createBucketError &&
      !createBucketError.message.toLowerCase().includes('already exists')
    ) {
      return {
        status: 500,
        body: {
          error: `Não foi possível preparar o bucket de avatares: ${createBucketError.message}`,
        },
      };
    }
  }

  const fileName = `avatar-${crypto.randomUUID()}.${imageType.ext}`;
  const { error: uploadError } = await admin.client.storage
    .from(AVATAR_BUCKET)
    .upload(fileName, bytes, {
      contentType: imageType.mime,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    return { status: 500, body: { error: uploadError.message } };
  }

  const oldFileName = extractBucketFileName(previousAvatarUrl);
  if (oldFileName && oldFileName !== fileName) {
    await admin.client.storage.from(AVATAR_BUCKET).remove([oldFileName]);
  }

  const { data: publicUrlData } = admin.client.storage
    .from(AVATAR_BUCKET)
    .getPublicUrl(fileName);

  return {
    status: 200,
    body: { avatarUrl: publicUrlData.publicUrl },
  };
}

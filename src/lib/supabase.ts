import { createClient } from '@supabase/supabase-js';

const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured =
  Boolean(envUrl) &&
  Boolean(envAnonKey) &&
  !envUrl.includes('seu-projeto.supabase.co') &&
  !envUrl.includes('placeholder-project.supabase.co') &&
  !envAnonKey.includes('sua-chave-anon-publica-aqui');

const supabaseUrl = envUrl || 'https://placeholder-project.supabase.co';
const supabaseAnonKey = envAnonKey || 'placeholder-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

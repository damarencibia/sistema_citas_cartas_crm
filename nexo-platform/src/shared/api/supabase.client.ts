import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/types/supabase.gen';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
}

// Sin timeout, un fetch de auth/rest que se cuelga en la red del celular
// deja la UI esperando para siempre (p. ej. el spinner de login).
// Por eso todas las llamadas a Supabase llevan un aborto por tiempo:
// 30s por defecto, 120s para uploads de Storage (archivos, red móvil lenta).
const DEFAULT_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 120_000;

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const timeoutMs = url.includes('/storage/v1/') ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(
      new DOMException(
        `La solicitud a Supabase superó los ${Math.round(timeoutMs / 1000)}s. Revisá tu conexión e intentá de nuevo.`,
        'TimeoutError',
      ),
    );
  }, timeoutMs);

  const callerSignal =
    init?.signal ?? (typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined);
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener('abort', () => controller.abort(callerSignal.reason), {
        once: true,
      });
    }
  }

  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timeoutId));
}

export const supabase = createClient<Database>(supabaseUrl || '', supabaseAnonKey || '', {
  global: { fetch: fetchWithTimeout },
});

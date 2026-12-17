-- =============================================================
-- Migración 20261217120000: plazo offline por tenant (PWA offline-first)
-- offline_max_hours = máximo de horas que el tenant puede trabajar sin
-- conexión antes de bloquear el acceso hasta reconectar (ver
-- src/shared/offline/config.ts). NULL = default global de la app
-- (VITE_OFFLINE_MAX_MS o 24 h si no hay env).
-- =============================================================

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS offline_max_hours integer;

ALTER TABLE public.tenants
  DROP CONSTRAINT IF EXISTS tenants_offline_max_hours_check;

ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_offline_max_hours_check
  CHECK (offline_max_hours IS NULL OR offline_max_hours > 0);

COMMENT ON COLUMN public.tenants.offline_max_hours IS
  'Plazo máximo (horas) sin conexión permitido al tenant en la PWA offline. NULL = default global (24 h).';

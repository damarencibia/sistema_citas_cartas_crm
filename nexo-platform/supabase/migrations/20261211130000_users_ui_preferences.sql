-- Preferencias de apariencia por usuario (consola Modo Dios / plataforma).
-- Se guardan en la fila propia de public.users para sincronizar entre dispositivos.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS ui_preferences JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.users.ui_preferences IS
  'Preferencias UI del usuario. Ej.: {"primary":"#FC4C13","secondary":"#808080"}';

-- Permitir que cada usuario autenticado actualice solo su propia fila
-- (necesario para guardar ui_preferences; antes solo existía SELECT).
DROP POLICY IF EXISTS users_update_own ON public.users;

CREATE POLICY users_update_own ON public.users
  FOR UPDATE TO authenticated
  USING (supabase_user_id = auth.uid())
  WITH CHECK (supabase_user_id = auth.uid());

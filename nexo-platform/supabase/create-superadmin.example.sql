-- =============================================================
-- Crear la cuenta "Modo Dios" (super_admin)
-- -------------------------------------------------------------
-- Esta cuenta NO pertenece a ningún tenant (tenant_id = NULL).
-- Solo hay un usuario. Ejecutar manualmente en el SQL Editor de
-- Supabase después de crear el usuario en Authentication.
--
-- Pasos:
--   1. Supabase Dashboard → Authentication → Users → "Add user"
--      (email + password, "Auto Confirm User" activado).
--   2. Copiar el UID del usuario recién creado.
--   3. Reemplazar 'AQUI-EL-AUTH-UID' abajo y ejecutar este script.
-- =============================================================

DO $$
DECLARE
  v_uid UUID := 'AQUI-EL-AUTH-UID';
  v_email TEXT;
BEGIN
  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'No existe un usuario de Auth con id %', v_uid;
  END IF;

  -- Rol en el JWT firmado (lo que leen las policies y las RPC).
  UPDATE auth.users
  SET raw_app_meta_data =
        COALESCE(raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object('role', 'super_admin')
  WHERE id = v_uid;

  -- Perfil en public.users (sin tenant).
  INSERT INTO public.users (tenant_id, supabase_user_id, email, first_name, last_name, role)
  VALUES (NULL, v_uid, v_email, 'Super', 'Admin', 'super_admin')
  ON CONFLICT (supabase_user_id) DO UPDATE
    SET tenant_id = NULL,
        role = 'super_admin',
        deleted_at = NULL;
END $$;

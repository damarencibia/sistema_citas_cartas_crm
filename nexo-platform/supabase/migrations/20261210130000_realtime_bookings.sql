-- =============================================================
-- Habilitar Realtime en `bookings` para que la agenda del tenant
-- se refresque automáticamente cuando entra/edita/cancela una
-- reserva (push vía websocket), sin pulsar el botón de refresh.
--
-- Idempotente: solo añade la tabla si aún no está publicada.
-- `walkin_queue` ya está publicada en la migración 000032.
-- =============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE bookings;
  END IF;
END $$;

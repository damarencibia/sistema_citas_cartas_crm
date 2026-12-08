-- ============================================================
-- 20261208150000_blocked_slots_insert_guard.sql
-- Evita que una cita nueva (o un cambio de horario) ocupe un
-- hueco bloqueado, incluido el hold de una oferta de lista de
-- espera. El trigger existente solo compara contra bookings.
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_blocked_slot_booking()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.blocked_slots bs
    WHERE bs.employee_id = NEW.employee_id
      AND bs.date = NEW.date
      AND NEW.start_time < bs.end_time
      AND NEW.end_time > bs.start_time
  ) THEN
    RAISE EXCEPTION 'El horario está bloqueado y no está disponible.';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_prevent_blocked_slot_booking ON public.bookings;

CREATE TRIGGER trg_prevent_blocked_slot_booking
BEFORE INSERT OR UPDATE OF date, start_time, end_time, employee_id ON public.bookings
FOR EACH ROW
WHEN (NEW.deleted_at IS NULL AND NEW.status <> 'cancelled')
EXECUTE FUNCTION public.prevent_blocked_slot_booking();

-- La función solo se ejecuta desde el trigger.
REVOKE ALL ON FUNCTION public.prevent_blocked_slot_booking() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prevent_blocked_slot_booking() FROM anon;
REVOKE ALL ON FUNCTION public.prevent_blocked_slot_booking() FROM authenticated;

-- Permitir a la aplicación (staff autenticado) disparar la expiración de ofertas
-- vencidas. El cron del servidor corre cada minuto, pero la agenda también la
-- invoca al refrescar tras cambios de slot para que el turno vuelva a quedar
-- disponible (o pase al siguiente en cola) si nadie lo ocupó.
--
-- Aditivo: revierte parcialmente el REVOKE de expire_waitlist_offers()
-- restringido a PUBLIC/anon/authenticated en 20261208140000_waitlist_freed_slot_flow.
GRANT EXECUTE ON FUNCTION public.expire_waitlist_offers() TO authenticated;

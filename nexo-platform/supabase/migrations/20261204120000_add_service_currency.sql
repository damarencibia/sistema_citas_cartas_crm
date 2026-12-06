-- Service prices are now evaluated in CUP or USD.
-- The stored `price` remains in cents (of the selected currency), so existing
-- amounts do not change — only the currency they are denominated in (default CUP).
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'CUP'
  CHECK (currency IN ('CUP', 'USD'));

-- Recargar el schema cache de PostgREST para que la columna sea visible vía API.
NOTIFY pgrst, 'reload schema';

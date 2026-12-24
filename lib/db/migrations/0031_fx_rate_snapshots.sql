CREATE TABLE IF NOT EXISTS fx_rate_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_currency char(3) NOT NULL DEFAULT 'USD' CHECK (base_currency = 'USD'),
  rate_date date NOT NULL,
  rates jsonb NOT NULL CHECK (jsonb_typeof(rates) = 'object'),
  fallback_dates jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(fallback_dates) = 'object'),
  provider text NOT NULL,
  provider_updated_at timestamptz NOT NULL,
  next_update_at timestamptz NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fx_rate_snapshots_base_date_unique UNIQUE (base_currency, rate_date)
);
CREATE INDEX IF NOT EXISTS fx_rate_snapshots_rate_date_idx ON fx_rate_snapshots (rate_date DESC);
-- FX reference rates are accessed only through authenticated API routes.
REVOKE ALL ON TABLE fx_rate_snapshots FROM PUBLIC;
ALTER TABLE fx_rate_snapshots ENABLE ROW LEVEL SECURITY;
DO $fx_roles$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE fx_rate_snapshots FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE fx_rate_snapshots FROM authenticated';
  END IF;
END
$fx_roles$;

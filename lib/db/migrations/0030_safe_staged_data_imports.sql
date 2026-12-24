CREATE TABLE IF NOT EXISTS data_import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  file_name text NOT NULL,
  file_size integer NOT NULL CHECK (file_size > 0 AND file_size <= 1000000),
  file_sha256 text NOT NULL CHECK (file_sha256 ~ '^[a-f0-9]{64}$'),
  target_type text NOT NULL CHECK (target_type IN ('customers', 'inventory')),
  status text NOT NULL DEFAULT 'preview' CHECK (status IN ('preview', 'validated', 'committed', 'cancelled')),
  headers jsonb NOT NULL,
  mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  row_count integer NOT NULL DEFAULT 0 CHECK (row_count >= 0 AND row_count <= 5000),
  valid_count integer NOT NULL DEFAULT 0 CHECK (valid_count >= 0),
  invalid_count integer NOT NULL DEFAULT 0 CHECK (invalid_count >= 0),
  duplicate_count integer NOT NULL DEFAULT 0 CHECK (duplicate_count >= 0),
  committed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS data_import_batches_business_created_idx ON data_import_batches (business_id, created_at);
CREATE INDEX IF NOT EXISTS data_import_batches_business_status_idx ON data_import_batches (business_id, status);

CREATE TABLE IF NOT EXISTS data_import_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES data_import_batches(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  row_number integer NOT NULL CHECK (row_number > 1),
  source_data jsonb NOT NULL,
  mapped_data jsonb,
  validation_errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'unmapped' CHECK (status IN ('unmapped', 'valid', 'invalid', 'duplicate', 'committed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT data_import_rows_batch_row_unique UNIQUE (batch_id, row_number)
);
CREATE INDEX IF NOT EXISTS data_import_rows_business_batch_idx ON data_import_rows (business_id, batch_id);

-- These tables are accessed only through the authenticated API server, which derives
-- business_id from the opaque server-side session. Keep them unavailable to public
-- Data API roles even when Supabase grants broad defaults to newly created tables.
REVOKE ALL ON TABLE data_import_batches, data_import_rows FROM PUBLIC;
ALTER TABLE data_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_import_rows ENABLE ROW LEVEL SECURITY;
DO $data_import_roles$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE data_import_batches, data_import_rows FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE data_import_batches, data_import_rows FROM authenticated';
  END IF;
END
$data_import_roles$;

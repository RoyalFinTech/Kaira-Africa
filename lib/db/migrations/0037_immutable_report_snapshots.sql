-- Phase 5: immutable, business-scoped aggregate report snapshots.
CREATE TABLE report_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  report_type text NOT NULL CHECK (report_type IN ('revenue','transaction','customer','activity')),
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  timezone text NOT NULL,
  method_version text NOT NULL,
  source_coverage jsonb NOT NULL,
  source_watermarks jsonb NOT NULL,
  payload jsonb NOT NULL,
  content_hash text NOT NULL CHECK (content_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX report_snapshots_report_unique_idx ON report_snapshots(report_id);
CREATE INDEX report_snapshots_business_created_idx ON report_snapshots(business_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_report_snapshot_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'report_snapshots is immutable; UPDATE and DELETE are prohibited'
    USING ERRCODE = '55000';
END;
$$;
DROP TRIGGER IF EXISTS report_snapshots_immutable ON report_snapshots;
CREATE TRIGGER report_snapshots_immutable
  BEFORE UPDATE OR DELETE ON report_snapshots
  FOR EACH ROW EXECUTE FUNCTION prevent_report_snapshot_mutation();

REVOKE ALL ON TABLE report_snapshots FROM PUBLIC;
ALTER TABLE report_snapshots ENABLE ROW LEVEL SECURITY;
DO $report_snapshot_roles$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE report_snapshots FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE report_snapshots FROM authenticated';
  END IF;
END
$report_snapshot_roles$;
REVOKE ALL ON FUNCTION prevent_report_snapshot_mutation() FROM PUBLIC;

-- Phase 5: persist reusable report definitions and append-only export history.
ALTER TABLE reports
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS method_version text,
  ADD COLUMN IF NOT EXISTS snapshot_signature text;

CREATE INDEX IF NOT EXISTS reports_business_created_idx
  ON reports (business_id, created_at DESC);

CREATE TABLE IF NOT EXISTS report_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 100),
  description text NOT NULL DEFAULT '',
  type text NOT NULL CHECK (type IN ('revenue','transaction','customer','activity','team','statistical','spc')),
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
CREATE INDEX IF NOT EXISTS report_definitions_business_created_idx
  ON report_definitions (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS report_definitions_business_type_idx
  ON report_definitions (business_id, type);

CREATE TABLE IF NOT EXISTS report_export_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  report_id uuid REFERENCES reports(id) ON DELETE SET NULL,
  definition_id uuid REFERENCES report_definitions(id) ON DELETE SET NULL,
  format text NOT NULL CHECK (format IN ('pdf','xlsx')),
  title text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  action text NOT NULL DEFAULT 'generated_and_served'
    CHECK (action = 'generated_and_served'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS report_export_events_business_created_idx
  ON report_export_events (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS report_export_events_actor_created_idx
  ON report_export_events (actor_user_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_report_export_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'report_export_events is append-only; UPDATE and DELETE are prohibited'
    USING ERRCODE = '55000';
END;
$$;
DROP TRIGGER IF EXISTS report_export_events_immutable ON report_export_events;
CREATE TRIGGER report_export_events_immutable
  BEFORE UPDATE OR DELETE ON report_export_events
  FOR EACH ROW EXECUTE FUNCTION prevent_report_export_event_mutation();

REVOKE ALL ON TABLE report_definitions, report_export_events FROM PUBLIC;
ALTER TABLE report_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_export_events ENABLE ROW LEVEL SECURITY;
DO $report_history_roles$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE report_definitions, report_export_events FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE report_definitions, report_export_events FROM authenticated';
  END IF;
END
$report_history_roles$;

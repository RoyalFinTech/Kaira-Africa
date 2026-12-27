-- Phase 5: explicit per-user report viewing and download permissions.
CREATE TABLE report_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  recipient_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  can_view boolean NOT NULL DEFAULT false,
  can_download boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT report_access_grants_permission_required CHECK (can_view OR can_download),
  CONSTRAINT report_access_grants_report_recipient_unique UNIQUE (report_id, recipient_user_id)
);
CREATE INDEX report_access_grants_business_recipient_idx ON report_access_grants (business_id, recipient_user_id);
CREATE TABLE report_access_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE RESTRICT,
  grant_id uuid REFERENCES report_access_grants(id) ON DELETE RESTRICT,
  actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  recipient_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('granted','updated','revoked')),
  permissions jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX report_access_events_business_created_idx ON report_access_events (business_id, created_at DESC);
CREATE INDEX report_access_events_report_created_idx ON report_access_events (report_id, created_at DESC);
CREATE OR REPLACE FUNCTION prevent_report_access_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'report_access_events is append-only; UPDATE and DELETE are prohibited'
    USING ERRCODE = '55000';
END;
$$;
CREATE TRIGGER report_access_events_immutable BEFORE UPDATE OR DELETE ON report_access_events
FOR EACH ROW EXECUTE FUNCTION prevent_report_access_event_mutation();
REVOKE ALL ON TABLE report_access_grants, report_access_events FROM PUBLIC;
ALTER TABLE report_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_access_events ENABLE ROW LEVEL SECURITY;
DO $report_access_roles$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE report_access_grants, report_access_events FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE report_access_grants, report_access_events FROM authenticated';
  END IF;
END
$report_access_roles$;

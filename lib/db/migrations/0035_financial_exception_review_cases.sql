-- Phase 4: exception cases, evidence comments and reconciliation run snapshots.
ALTER TABLE financial_audit_events
  DROP CONSTRAINT IF EXISTS financial_audit_events_event_type_check;
ALTER TABLE financial_audit_events
  ADD CONSTRAINT financial_audit_events_event_type_check
  CHECK (event_type IN (
    'reconciliation_link_created',
    'reconciliation_link_reversed',
    'duplicate_candidate_reviewed',
    'review_case_opened',
    'review_case_assigned',
    'review_case_status_changed',
    'review_case_comment_added',
    'review_case_resolved',
    'review_case_dismissed',
    'reconciliation_run_created'
  ));

ALTER TABLE financial_audit_events
  DROP CONSTRAINT IF EXISTS financial_audit_events_entity_type_check;
ALTER TABLE financial_audit_events
  ADD CONSTRAINT financial_audit_events_entity_type_check
  CHECK (entity_type IN (
    'reconciliation_link',
    'duplicate_candidate',
    'review_case',
    'review_case_comment',
    'reconciliation_run'
  ));

CREATE TABLE IF NOT EXISTS financial_review_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  case_key text NOT NULL CHECK (length(case_key) BETWEEN 1 AND 1000),
  case_type text NOT NULL CHECK (case_type IN (
    'transaction_integrity',
    'ledger_integrity',
    'duplicate_candidate',
    'reconciliation_difference',
    'risk_flag'
  )),
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN (
    'open', 'in_review', 'pending_approval', 'resolved', 'dismissed'
  )),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 3 AND 200),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 3 AND 4000),
  source_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  assigned_to uuid,
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  resolution_reason text,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT financial_review_cases_business_key_unique UNIQUE (business_id, case_key),
  CONSTRAINT financial_review_cases_resolution_check CHECK (
    (status NOT IN ('resolved', 'dismissed') AND resolved_at IS NULL AND resolved_by IS NULL AND resolution_reason IS NULL)
    OR
    (status IN ('resolved', 'dismissed') AND resolved_at IS NOT NULL AND resolved_by IS NOT NULL
      AND resolution_reason IS NOT NULL AND length(btrim(resolution_reason)) BETWEEN 3 AND 1000)
  ),
  CONSTRAINT financial_review_cases_source_refs_array CHECK (jsonb_typeof(source_refs) = 'array'),
  CONSTRAINT financial_review_cases_evidence_array CHECK (jsonb_typeof(evidence) = 'array')
);

CREATE INDEX IF NOT EXISTS financial_review_cases_business_status_created_idx
  ON financial_review_cases (business_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS financial_review_cases_business_assignee_idx
  ON financial_review_cases (business_id, assigned_to, status);

CREATE TABLE IF NOT EXISTS financial_review_case_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  case_id uuid NOT NULL REFERENCES financial_review_cases(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL,
  comment text NOT NULL CHECK (length(btrim(comment)) BETWEEN 1 AND 4000),
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(evidence) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS financial_review_case_comments_business_case_idx
  ON financial_review_case_comments (business_id, case_id, created_at DESC);

CREATE TABLE IF NOT EXISTS financial_reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  method_version text NOT NULL,
  status_snapshot jsonb NOT NULL,
  integrity_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS financial_reconciliation_runs_business_created_idx
  ON financial_reconciliation_runs (business_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_financial_review_case_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() <= 1 THEN
    RAISE EXCEPTION 'Financial review cases cannot be deleted; resolve or dismiss the case instead'
      USING ERRCODE = '55000';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS financial_review_cases_no_delete ON financial_review_cases;
CREATE TRIGGER financial_review_cases_no_delete
  BEFORE DELETE ON financial_review_cases
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_review_case_delete();

CREATE OR REPLACE FUNCTION prevent_financial_case_comment_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Financial review case comments are append-only; UPDATE and direct DELETE are prohibited'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS financial_review_case_comments_immutable ON financial_review_case_comments;
CREATE TRIGGER financial_review_case_comments_immutable
  BEFORE UPDATE OR DELETE ON financial_review_case_comments
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_case_comment_mutation();

CREATE OR REPLACE FUNCTION prevent_financial_reconciliation_run_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Financial reconciliation runs are append-only; UPDATE and DELETE are prohibited'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS financial_reconciliation_runs_immutable ON financial_reconciliation_runs;
CREATE TRIGGER financial_reconciliation_runs_immutable
  BEFORE UPDATE OR DELETE ON financial_reconciliation_runs
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_reconciliation_run_mutation();

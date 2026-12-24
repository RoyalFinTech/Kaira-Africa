-- Phase 4: reviewer decisions for duplicate candidates.
-- Decisions are append-only and never mutate transaction or ledger source rows.
ALTER TABLE financial_audit_events
  DROP CONSTRAINT IF EXISTS financial_audit_events_event_type_check;
ALTER TABLE financial_audit_events
  ADD CONSTRAINT financial_audit_events_event_type_check
  CHECK (event_type IN (
    'reconciliation_link_created',
    'reconciliation_link_reversed',
    'duplicate_candidate_reviewed'
  ));

ALTER TABLE financial_audit_events
  DROP CONSTRAINT IF EXISTS financial_audit_events_entity_type_check;
ALTER TABLE financial_audit_events
  ADD CONSTRAINT financial_audit_events_entity_type_check
  CHECK (entity_type IN ('reconciliation_link', 'duplicate_candidate'));

CREATE TABLE IF NOT EXISTS financial_duplicate_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  candidate_key text NOT NULL CHECK (length(candidate_key) BETWEEN 1 AND 1000),
  transaction_ids uuid[] NOT NULL CHECK (
    array_length(transaction_ids, 1) = 2 AND transaction_ids[1] <> transaction_ids[2]
  ),
  decision text NOT NULL CHECK (decision IN (
    'confirmed_duplicate',
    'not_duplicate',
    'needs_evidence'
  )),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 1000),
  candidate_snapshot jsonb NOT NULL,
  reviewer_user_id uuid NOT NULL,
  reviewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS financial_duplicate_reviews_business_candidate_idx
  ON financial_duplicate_reviews (business_id, candidate_key, reviewed_at DESC);
CREATE INDEX IF NOT EXISTS financial_duplicate_reviews_business_reviewed_idx
  ON financial_duplicate_reviews (business_id, reviewed_at DESC);

CREATE OR REPLACE FUNCTION prevent_financial_duplicate_review_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'financial_duplicate_reviews is append-only; UPDATE and DELETE are prohibited'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS financial_duplicate_reviews_immutable ON financial_duplicate_reviews;
CREATE TRIGGER financial_duplicate_reviews_immutable
  BEFORE UPDATE OR DELETE ON financial_duplicate_reviews
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_duplicate_review_mutation();

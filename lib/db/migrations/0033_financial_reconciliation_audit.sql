-- Phase 4: explicit transaction-to-ledger links and immutable audit events.
-- Existing rows are deliberately NOT auto-linked or backfilled.
CREATE UNIQUE INDEX IF NOT EXISTS transactions_business_id_id_unique
  ON transactions (business_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS daily_ledger_business_id_id_unique
  ON daily_ledger_entries (business_id, id);

CREATE TABLE IF NOT EXISTS financial_reconciliation_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  transaction_id uuid NOT NULL,
  ledger_entry_id uuid NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  reversed_at timestamptz,
  reversed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reversal_reason text,
  CONSTRAINT financial_reconciliation_links_transaction_business_fk
    FOREIGN KEY (business_id, transaction_id)
    REFERENCES transactions (business_id, id) ON DELETE CASCADE,
  CONSTRAINT financial_reconciliation_links_ledger_business_fk
    FOREIGN KEY (business_id, ledger_entry_id)
    REFERENCES daily_ledger_entries (business_id, id) ON DELETE CASCADE,
  CONSTRAINT financial_reconciliation_links_pair_unique
    UNIQUE (business_id, transaction_id, ledger_entry_id),
  CONSTRAINT financial_reconciliation_links_reversal_check
    CHECK (
      (reversed_at IS NULL AND reversed_by IS NULL AND reversal_reason IS NULL)
      OR
      (reversed_at IS NOT NULL AND reversal_reason IS NOT NULL
       AND length(btrim(reversal_reason)) BETWEEN 3 AND 1000)
    )
);

CREATE INDEX IF NOT EXISTS financial_reconciliation_links_business_created_idx
  ON financial_reconciliation_links (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS financial_reconciliation_links_transaction_active_idx
  ON financial_reconciliation_links (business_id, transaction_id)
  WHERE reversed_at IS NULL;
CREATE INDEX IF NOT EXISTS financial_reconciliation_links_ledger_active_idx
  ON financial_reconciliation_links (business_id, ledger_entry_id)
  WHERE reversed_at IS NULL;

CREATE TABLE IF NOT EXISTS financial_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'reconciliation_link_created',
    'reconciliation_link_reversed'
  )),
  entity_type text NOT NULL CHECK (entity_type = 'reconciliation_link'),
  entity_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 1000),
  before_state jsonb,
  after_state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS financial_audit_events_business_created_idx
  ON financial_audit_events (business_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_financial_audit_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'financial_audit_events is append-only; UPDATE and DELETE are prohibited'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS financial_audit_events_immutable ON financial_audit_events;
CREATE TRIGGER financial_audit_events_immutable
  BEFORE UPDATE OR DELETE ON financial_audit_events
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_audit_event_mutation();

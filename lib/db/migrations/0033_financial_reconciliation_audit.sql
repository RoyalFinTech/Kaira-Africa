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
  created_by uuid NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  reversed_at timestamptz,
  reversed_by uuid,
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
  actor_user_id uuid NOT NULL,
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

-- Active reconciliation allocations freeze the financial identity of source rows.
-- A reviewer must reverse the link before changing/deleting either source.
CREATE OR REPLACE FUNCTION prevent_active_reconciliation_source_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF TG_TABLE_NAME = 'transactions' AND EXISTS (
      SELECT 1 FROM financial_reconciliation_links
       WHERE business_id = OLD.business_id AND transaction_id = OLD.id AND reversed_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Reverse active reconciliation links before deleting a transaction'
        USING ERRCODE = '55000';
    END IF;
    IF TG_TABLE_NAME = 'daily_ledger_entries' AND EXISTS (
      SELECT 1 FROM financial_reconciliation_links
       WHERE business_id = OLD.business_id AND ledger_entry_id = OLD.id AND reversed_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Reverse active reconciliation links before deleting a ledger entry'
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_TABLE_NAME = 'transactions' AND EXISTS (
    SELECT 1 FROM financial_reconciliation_links
     WHERE business_id = OLD.business_id AND transaction_id = OLD.id AND reversed_at IS NULL
  ) AND (
    NEW.business_id IS DISTINCT FROM OLD.business_id OR
    NEW.amount_minor IS DISTINCT FROM OLD.amount_minor OR
    NEW.currency IS DISTINCT FROM OLD.currency OR
    NEW.status IS DISTINCT FROM OLD.status
  ) THEN
    RAISE EXCEPTION 'Reverse active reconciliation links before changing transaction amount, currency, business or status'
      USING ERRCODE = '55000';
  END IF;

  IF TG_TABLE_NAME = 'daily_ledger_entries' AND EXISTS (
    SELECT 1 FROM financial_reconciliation_links
     WHERE business_id = OLD.business_id AND ledger_entry_id = OLD.id AND reversed_at IS NULL
  ) AND (
    NEW.business_id IS DISTINCT FROM OLD.business_id OR
    NEW.amount_minor IS DISTINCT FROM OLD.amount_minor OR
    NEW.currency IS DISTINCT FROM OLD.currency OR
    NEW.status IS DISTINCT FROM OLD.status
  ) THEN
    RAISE EXCEPTION 'Reverse active reconciliation links before changing ledger amount, currency, business or status'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS transactions_reconciliation_source_guard ON transactions;
CREATE TRIGGER transactions_reconciliation_source_guard
  BEFORE UPDATE OR DELETE ON transactions
  FOR EACH ROW EXECUTE FUNCTION prevent_active_reconciliation_source_mutation();

DROP TRIGGER IF EXISTS daily_ledger_reconciliation_source_guard ON daily_ledger_entries;
CREATE TRIGGER daily_ledger_reconciliation_source_guard
  BEFORE UPDATE OR DELETE ON daily_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION prevent_active_reconciliation_source_mutation();

-- A link is immutable except for one transition from active to reversed.
CREATE OR REPLACE FUNCTION protect_financial_reconciliation_link()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- Permit FK-driven cleanup only when a source/business row is being
    -- deleted after all active allocations have first been reversed.
    IF pg_trigger_depth() <= 1 THEN
      RAISE EXCEPTION 'Financial reconciliation links cannot be deleted; reverse the link instead'
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.reversed_at IS NOT NULL OR NEW.reversed_at IS NULL OR NEW.reversed_by IS NULL
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.business_id IS DISTINCT FROM OLD.business_id
     OR NEW.transaction_id IS DISTINCT FROM OLD.transaction_id
     OR NEW.ledger_entry_id IS DISTINCT FROM OLD.ledger_entry_id
     OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.reason IS DISTINCT FROM OLD.reason
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Reconciliation links are immutable; only a one-time reversal is allowed'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS financial_reconciliation_links_protected ON financial_reconciliation_links;
CREATE TRIGGER financial_reconciliation_links_protected
  BEFORE UPDATE OR DELETE ON financial_reconciliation_links
  FOR EACH ROW EXECUTE FUNCTION protect_financial_reconciliation_link();

-- A business deletion must not cascade away any still-active allocation.
CREATE OR REPLACE FUNCTION prevent_business_delete_with_active_reconciliation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM financial_reconciliation_links
     WHERE business_id = OLD.id AND reversed_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Reverse active reconciliation links before deleting this business'
      USING ERRCODE = '55000';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS businesses_reconciliation_delete_guard ON businesses;
CREATE TRIGGER businesses_reconciliation_delete_guard
  BEFORE DELETE ON businesses
  FOR EACH ROW EXECUTE FUNCTION prevent_business_delete_with_active_reconciliation();

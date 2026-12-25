-- Phase 5: persist a deterministic source link for inventory sales recorded through Daily Ledger.
-- Existing movements are deliberately left unlinked; no historical inference or backfill is performed.
ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS daily_ledger_entry_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS inventory_movements_daily_ledger_entry_unique
  ON inventory_movements (daily_ledger_entry_id)
  WHERE daily_ledger_entry_id IS NOT NULL;

ALTER TABLE inventory_movements
  DROP CONSTRAINT IF EXISTS inventory_movements_daily_ledger_entry_business_fk;
ALTER TABLE inventory_movements
  ADD CONSTRAINT inventory_movements_daily_ledger_entry_business_fk
  FOREIGN KEY (business_id, daily_ledger_entry_id)
  REFERENCES daily_ledger_entries (business_id, id)
  ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION validate_inventory_daily_ledger_link()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  ledger_entry daily_ledger_entries%ROWTYPE;
BEGIN
  IF NEW.daily_ledger_entry_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT * INTO ledger_entry
    FROM daily_ledger_entries
   WHERE business_id = NEW.business_id AND id = NEW.daily_ledger_entry_id;
  IF NOT FOUND OR ledger_entry.entry_type <> 'sale'
     OR ledger_entry.product_id IS DISTINCT FROM NEW.product_id
     OR ledger_entry.quantity IS NULL
     OR NEW.quantity_delta <> -ledger_entry.quantity
     OR NEW.type <> 'sale' THEN
    RAISE EXCEPTION 'Inventory movement must match its linked Daily Ledger sale product and quantity'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS inventory_movements_daily_ledger_link_guard ON inventory_movements;
CREATE TRIGGER inventory_movements_daily_ledger_link_guard
  BEFORE INSERT OR UPDATE OF business_id, product_id, quantity_delta, type, daily_ledger_entry_id
  ON inventory_movements
  FOR EACH ROW EXECUTE FUNCTION validate_inventory_daily_ledger_link();

-- Inventory source-link decisions are recorded in the existing append-only audit stream.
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
    'reconciliation_run_created',
    'inventory_movement_link_created',
    'inventory_movement_link_reversed'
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
    'reconciliation_run',
    'inventory_movement_link'
  ));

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
  ON DELETE RESTRICT;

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

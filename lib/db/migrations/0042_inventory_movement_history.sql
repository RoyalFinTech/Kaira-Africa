ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS movement_date date NOT NULL DEFAULT CURRENT_DATE;

ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS related_daily_ledger_entry_id uuid;

CREATE INDEX IF NOT EXISTS inventory_movements_product_date_idx
  ON inventory_movements (business_id, product_id, movement_date);

CREATE INDEX IF NOT EXISTS inventory_movements_related_ledger_idx
  ON inventory_movements (business_id, related_daily_ledger_entry_id);

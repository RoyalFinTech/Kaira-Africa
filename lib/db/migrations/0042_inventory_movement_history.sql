ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS movement_date date;

ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS related_daily_ledger_entry_id uuid;

UPDATE inventory_movements AS movement
SET movement_date = COALESCE(
  (
    SELECT ledger.recorded_date
    FROM daily_ledger_entries AS ledger
    WHERE ledger.id = movement.daily_ledger_entry_id
      AND ledger.business_id = movement.business_id
  ),
  movement.created_at::date,
  CURRENT_DATE
)
WHERE movement.movement_date IS NULL;

ALTER TABLE inventory_movements
  ALTER COLUMN movement_date SET DEFAULT CURRENT_DATE,
  ALTER COLUMN movement_date SET NOT NULL;

CREATE INDEX IF NOT EXISTS inventory_movements_product_date_idx
  ON inventory_movements (business_id, product_id, movement_date);

CREATE INDEX IF NOT EXISTS inventory_movements_related_ledger_idx
  ON inventory_movements (business_id, related_daily_ledger_entry_id);

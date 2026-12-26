ALTER TABLE daily_ledger_entries
  ADD COLUMN IF NOT EXISTS related_entry_id uuid;

CREATE INDEX IF NOT EXISTS daily_ledger_related_entry_idx
  ON daily_ledger_entries (business_id, related_entry_id);

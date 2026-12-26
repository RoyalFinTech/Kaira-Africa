-- Link an individual customer repayment to the credit entry it settles.
ALTER TABLE daily_ledger_entries
  ADD COLUMN IF NOT EXISTS related_debt_entry_id uuid;

CREATE INDEX IF NOT EXISTS daily_ledger_related_debt_idx
  ON daily_ledger_entries (business_id, related_debt_entry_id);

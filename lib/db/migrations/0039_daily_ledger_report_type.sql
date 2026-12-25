-- Phase 5: add a source-backed Daily Ledger report type without rewriting history.
ALTER TYPE report_type ADD VALUE IF NOT EXISTS 'daily_ledger';

ALTER TABLE report_snapshots
  DROP CONSTRAINT IF EXISTS report_snapshots_report_type_check;
ALTER TABLE report_snapshots
  ADD CONSTRAINT report_snapshots_report_type_check
  CHECK (report_type IN ('revenue','transaction','customer','activity','daily_ledger'));

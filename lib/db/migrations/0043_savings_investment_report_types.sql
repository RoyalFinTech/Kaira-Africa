-- Phase 5: allow immutable report snapshots for savings and investment sources.
ALTER TYPE report_type ADD VALUE IF NOT EXISTS 'savings';
ALTER TYPE report_type ADD VALUE IF NOT EXISTS 'investment';

ALTER TABLE report_snapshots
  DROP CONSTRAINT IF EXISTS report_snapshots_report_type_check;
ALTER TABLE report_snapshots
  ADD CONSTRAINT report_snapshots_report_type_check
  CHECK (report_type IN ('revenue','transaction','customer','activity','daily_ledger','inventory','savings','investment'));

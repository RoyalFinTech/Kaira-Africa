-- Phase 5: align saved report definition types with the complete source-backed catalogue.
-- Migration 0036 predated the Daily Ledger, inventory, savings and investment report sources.
ALTER TABLE report_definitions
  DROP CONSTRAINT IF EXISTS report_definitions_type_check;

ALTER TABLE report_definitions
  ADD CONSTRAINT report_definitions_type_check
  CHECK (type IN (
    'revenue',
    'transaction',
    'customer',
    'activity',
    'daily_ledger',
    'inventory',
    'savings',
    'investment',
    'team',
    'statistical',
    'spc'
  ));

ALTER TABLE work_time_entries
  ADD COLUMN IF NOT EXISTS online_seconds integer NOT NULL DEFAULT 0;

-- Visible online time is accumulated only across short heartbeats from the
-- signed-in app while the browser tab is visible. Existing sessions start at 0.

ALTER TABLE work_time_entries
  ADD COLUMN IF NOT EXISTS last_heartbeat_at timestamptz;

CREATE INDEX IF NOT EXISTS work_time_entries_presence_idx
  ON work_time_entries (business_id, last_heartbeat_at);

-- Existing open sessions are not assumed to be online. They become visible
-- only after the signed-in worker explicitly starts a session and heartbeats.

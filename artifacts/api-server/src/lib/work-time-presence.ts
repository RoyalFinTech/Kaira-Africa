export const WORK_PRESENCE_ONLINE_WINDOW_MS = 90_000;
export const WORK_PRESENCE_HEARTBEAT_MAX_GAP_MS = 20_000;

/** A user is online only after an explicit timer start and a recent visible-tab heartbeat. */
export function isWorkPresenceOnline(lastHeartbeatAt: Date | null | undefined, now = Date.now()): boolean {
  if (!lastHeartbeatAt) return false;
  const age = now - lastHeartbeatAt.getTime();
  return age >= -30_000 && age <= WORK_PRESENCE_ONLINE_WINDOW_MS;
}

/** Count only short gaps between visible-tab heartbeats; long gaps are treated as away/offline. */
export function secondsBetweenWorkPresenceHeartbeats(
  lastHeartbeatAt: Date | null | undefined,
  now = Date.now(),
): number {
  if (!lastHeartbeatAt) return 0;
  const elapsed = now - lastHeartbeatAt.getTime();
  if (elapsed <= 0 || elapsed > WORK_PRESENCE_HEARTBEAT_MAX_GAP_MS) return 0;
  return Math.floor(elapsed / 1000);
}

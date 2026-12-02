export const WORK_PRESENCE_ONLINE_WINDOW_MS = 90_000;

/** A user is online only after an explicit timer start and a recent visible-tab heartbeat. */
export function isWorkPresenceOnline(lastHeartbeatAt: Date | null | undefined, now = Date.now()): boolean {
  if (!lastHeartbeatAt) return false;
  const age = now - lastHeartbeatAt.getTime();
  return age >= -30_000 && age <= WORK_PRESENCE_ONLINE_WINDOW_MS;
}

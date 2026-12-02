import assert from "node:assert/strict";
import { test } from "node:test";
import { isWorkPresenceOnline, WORK_PRESENCE_ONLINE_WINDOW_MS } from "../src/lib/work-time-presence";

test("work presence requires a recent explicit heartbeat", () => {
  const now = Date.parse("2026-12-02T12:00:00.000Z");
  assert.equal(isWorkPresenceOnline(null, now), false);
  assert.equal(isWorkPresenceOnline(undefined, now), false);
  assert.equal(isWorkPresenceOnline(new Date(now - 30_000), now), true);
  assert.equal(isWorkPresenceOnline(new Date(now - WORK_PRESENCE_ONLINE_WINDOW_MS), now), true);
  assert.equal(isWorkPresenceOnline(new Date(now - WORK_PRESENCE_ONLINE_WINDOW_MS - 1), now), false);
  assert.equal(isWorkPresenceOnline(new Date(now + 60_000), now), false);
});

import assert from "node:assert/strict";
import test from "node:test";
import { normalizeInternationalPhone } from "../src/lib/phone";

test("normalizes Gambian numbers and preserves the network prefix", () => {
  assert.deepEqual(normalizeInternationalPhone("+220 87 123 4567"), { countryCode: "+220", number: "871234567" });
});

test("normalizes Sierra Leone, Nigeria, US and Canada calling codes", () => {
  assert.deepEqual(normalizeInternationalPhone("+232 76123456"), { countryCode: "+232", number: "76123456" });
  assert.deepEqual(normalizeInternationalPhone("+234 8012345678"), { countryCode: "+234", number: "8012345678" });
  assert.deepEqual(normalizeInternationalPhone("+1 (202) 555-0100"), { countryCode: "+1", number: "2025550100" });
});

test("accepts international prefix 00 and rejects unsupported or local-only inputs", () => {
  assert.deepEqual(normalizeInternationalPhone("00233 241234567"), { countryCode: "+233", number: "241234567" });
  assert.throws(() => normalizeInternationalPhone("8012345678"));
  assert.throws(() => normalizeInternationalPhone("+999123456789"));
});

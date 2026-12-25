import assert from "node:assert/strict";
import test from "node:test";
import { formatMinorUnitsExact } from "../src/lib/ai-currency-summary";

test("formats two-decimal currencies without floating-point conversion", () => {
  assert.equal(formatMinorUnitsExact("123456789012345", "GMD"), "1,234,567,890,123.45");
  assert.equal(formatMinorUnitsExact("12505", "NGN"), "125.05");
  assert.equal(formatMinorUnitsExact("-1", "SLE"), "-0.01");
});

test("formats zero-decimal currencies as whole units", () => {
  assert.equal(formatMinorUnitsExact("1234567", "XOF"), "1,234,567");
  assert.equal(formatMinorUnitsExact("0", "JPY"), "0");
});

test("formats three-decimal currencies using their ISO minor-unit exponent", () => {
  assert.equal(formatMinorUnitsExact("123456", "TND"), "123.456");
  assert.equal(formatMinorUnitsExact("5", "BHD"), "0.005");
});

test("rejects unsupported currencies and non-integer minor-unit values", () => {
  assert.throws(() => formatMinorUnitsExact("100", "ZZZ"), /Unsupported currency/);
  assert.throws(() => formatMinorUnitsExact("1.5", "GMD"), /integer string/);
});

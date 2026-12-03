import assert from "node:assert/strict";
import { test } from "node:test";
import { isProductionRuntime } from "../src/config/env";
import { resolveTokenPepper } from "../src/lib/runtime-secrets";

test("Render hosted service ID activates production safeguards when NODE_ENV defaults to development", () => {
  assert.equal(
    isProductionRuntime({
      NODE_ENV: "development",
      RENDER_SERVICE_ID: "srv-kaira-api",
    }),
    true,
  );
});

test("Render flag activates production safeguards when NODE_ENV defaults to development", () => {
  assert.equal(
    isProductionRuntime({
      NODE_ENV: "development",
      RENDER: "true",
    }),
    true,
  );
});

test("local development and CI test runtimes remain non-production", () => {
  assert.equal(isProductionRuntime({ NODE_ENV: "development" }), false);
  assert.equal(isProductionRuntime({ NODE_ENV: "test" }), false);
});

test("explicit production NODE_ENV remains production without Render metadata", () => {
  assert.equal(isProductionRuntime({ NODE_ENV: "production" }), true);
});

test("configured token pepper is used in production-like runtimes", () => {
  assert.equal(
    resolveTokenPepper("configured-secret", "unsafe-fallback", true, "SESSION_SECRET"),
    "configured-secret",
  );
});

test("missing token pepper fails closed in hosted/production runtimes", () => {
  assert.throws(
    () => resolveTokenPepper(undefined, "unsafe-fallback", true, "SESSION_SECRET"),
    /SESSION_SECRET is required/,
  );
});

test("development/test can still use the local fallback pepper", () => {
  assert.equal(
    resolveTokenPepper(undefined, "local-only-fallback", false, "SESSION_SECRET"),
    "local-only-fallback",
  );
});

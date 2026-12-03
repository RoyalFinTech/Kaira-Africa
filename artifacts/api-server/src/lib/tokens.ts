import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env, isProd } from "../config/env";
import { resolveTokenPepper } from "./runtime-secrets";

export type SessionKind = "usr" | "adm";

// Local development/test may use an explicitly insecure fallback. Render
// and production-like runtimes must fail closed rather than hash tokens
// with a predictable pepper if a secret was omitted from service config.
const SESSION_PEPPER = resolveTokenPepper(
  env.SESSION_SECRET,
  "dev-insecure-session-pepper",
  isProd,
  "SESSION_SECRET",
);

/**
 * Opaque bearer tokens are prefixed by session type ("usr_"/"adm_") so
 * requireUser/requireAdmin can route to the correct sessions table
 * without an extra lookup, and so a token can never be ambiguous
 * between the two entirely separate auth surfaces.
 */
export function generateSessionToken(kind: SessionKind): string {
  return `${kind}_${randomBytes(32).toString("hex")}`;
}

/**
 * These tokens already carry 256 bits of random entropy, so a leaked
 * hash table isn't brute-forceable regardless — HMAC-peppering with
 * SESSION_SECRET is defense-in-depth (e.g. against a hypothetical
 * hash-algorithm weakness) rather than the primary protection here.
 */
export function hashToken(rawToken: string): string {
  return createHmac("sha256", SESSION_PEPPER).update(rawToken).digest("hex");
}

// Keep password-reset token peppering independent from session tokens.
const RESET_PEPPER = resolveTokenPepper(
  env.PASSWORD_RESET_SECRET,
  "dev-insecure-reset-pepper",
  isProd,
  "PASSWORD_RESET_SECRET",
);

/** Separate from hashToken/SESSION_PEPPER — password reset tokens are
 * a distinct secret class from session tokens, peppered independently
 * so rotating one never affects the other. */
export function hashResetToken(rawToken: string): string {
  return createHmac("sha256", RESET_PEPPER).update(rawToken).digest("hex");
}

export function tokenKind(rawToken: string): SessionKind | null {
  if (rawToken.startsWith("usr_")) return "usr";
  if (rawToken.startsWith("adm_")) return "adm";
  return null;
}

/** Constant-time comparison for any raw secret values compared outside the DB layer. */
export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

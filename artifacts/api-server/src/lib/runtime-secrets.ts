/** Resolve a token-hashing pepper without allowing development fallbacks in production-like runtimes. */
export function resolveTokenPepper(
  configuredSecret: string | undefined,
  developmentFallback: string,
  productionRuntime: boolean,
  secretName: string,
): string {
  if (configuredSecret) return configuredSecret;
  if (productionRuntime) {
    throw new Error(
      `${secretName} is required before token hashing can run in a hosted/production runtime.`,
    );
  }
  return developmentFallback;
}

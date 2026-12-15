// Public site configuration. Values come from the environment so a preview
// build can never be indexed or submit to an API by accident.

export type Env = Record<string, string | undefined>;

const DEFAULT_SITE_URL = "https://nursebridges.com";

export function siteUrl(env: Env = process.env): string {
  const raw = env.NURSEBRIDGE_SITE_URL?.trim();
  return (raw || DEFAULT_SITE_URL).replace(/\/+$/, "");
}

// Search indexing stays off until the owner approves external promotion
// (decision review: no externally promoted service before launch gates clear).
export function indexingAllowed(env: Env = process.env): boolean {
  return env.NURSEBRIDGE_ALLOW_INDEXING === "true";
}

export const SERVICE_AREA_LABEL = "Atlanta metro, Georgia";

export const publicPaths = ["/", "/early-access", "/nurses", "/privacy"] as const;

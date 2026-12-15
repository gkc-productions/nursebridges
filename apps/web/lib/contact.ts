import type { Env } from "./site";

// The monitored address people use to withdraw an early-access request or stop
// contact. No address exists yet: until NURSEBRIDGE_CONTACT_EMAIL is set, pages
// show a visible placeholder that must be replaced before launch.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const CONTACT_PLACEHOLDER = "[CONTACT ADDRESS TO BE PROVIDED BEFORE LAUNCH]";

export function contactEmail(env: Env = process.env): string | null {
  const value = env.NURSEBRIDGE_CONTACT_EMAIL?.trim();
  return value && EMAIL_PATTERN.test(value) && value.length <= 254 ? value : null;
}

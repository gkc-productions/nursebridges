import type { Env } from "./site";

// Early-access requests from the public website are forwarded, unchanged in
// shape, to the existing API route POST /v1/access-requests/patient. The rules
// below mirror that route's schema so users see field errors before the API
// rejects a request. The API remains the authority.

export type RequesterType = "patient" | "family";

export type EarlyAccessPayload = {
  full_name: string;
  email: string;
  phone?: string;
  service_area: string;
  requester_type: RequesterType;
  contact_consent: true;
  website: string;
};

export type EarlyAccessField = "full_name" | "email" | "phone" | "service_area" | "requester_type" | "contact_consent";

export type ValidationResult =
  | { ok: true; payload: EarlyAccessPayload }
  | { ok: false; errors: Partial<Record<EarlyAccessField, string>> };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateEarlyAccess(input: unknown): ValidationResult {
  const body = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const errors: Partial<Record<EarlyAccessField, string>> = {};

  const fullName = text(body.full_name);
  if (fullName.length < 2 || fullName.length > 80) errors.full_name = "Enter your name (2 to 80 characters).";

  const email = text(body.email).toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) errors.email = "Enter a valid email address.";

  const phone = text(body.phone);
  if (phone && (phone.length < 7 || phone.length > 32)) errors.phone = "Enter a phone number, or leave this blank.";

  const serviceArea = text(body.service_area);
  if (serviceArea.length < 2 || serviceArea.length > 80) errors.service_area = "Enter your city or ZIP code.";

  const requesterType = body.requester_type;
  if (requesterType !== "patient" && requesterType !== "family") errors.requester_type = "Choose who the request is for.";

  if (body.contact_consent !== true) errors.contact_consent = "Please agree to be contacted about early access.";

  const website = typeof body.website === "string" ? body.website.slice(0, 200) : "";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    payload: {
      full_name: fullName,
      email,
      ...(phone ? { phone } : {}),
      service_area: serviceArea,
      requester_type: requesterType as RequesterType,
      contact_consent: true,
      website
    }
  };
}

export type ForwardResult = { status: number; body: { ok: boolean; message: string; reference?: string } };

export const NOT_OPEN_MESSAGE = "Early-access requests are not open on this website yet. Please check back soon.";
const UNAVAILABLE_MESSAGE = "We could not submit your request right now. Please try again later.";

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export function accessRequestEndpoint(env: Env = process.env): string | null {
  const base = env.NURSEBRIDGE_API_URL?.trim();
  if (!base) return null;
  return `${base.replace(/\/+$/, "")}/v1/access-requests/patient`;
}

export async function forwardEarlyAccess(
  payload: EarlyAccessPayload,
  options: { endpoint: string | null; fetchImpl?: FetchLike; timeoutMs?: number }
): Promise<ForwardResult> {
  if (!options.endpoint) return { status: 503, body: { ok: false, message: NOT_OPEN_MESSAGE } };

  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(options.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000)
    });
  } catch {
    return { status: 503, body: { ok: false, message: UNAVAILABLE_MESSAGE } };
  }

  // Only a request ID is passed back; upstream error details stay server-side.
  let reference: string | undefined;
  try {
    const data = (await response.json()) as { requestId?: unknown };
    if (typeof data.requestId === "string") reference = data.requestId.slice(0, 64);
  } catch {
    reference = undefined;
  }

  if (response.status === 202 || response.status === 200) {
    return { status: 202, body: { ok: true, message: "Request received.", reference } };
  }
  if (response.status === 429) {
    return { status: 429, body: { ok: false, message: "You recently sent a request. Please wait before trying again.", reference } };
  }
  if (response.status === 400) {
    return { status: 400, body: { ok: false, message: "Please check your details and try again.", reference } };
  }
  return { status: 503, body: { ok: false, message: UNAVAILABLE_MESSAGE, reference } };
}

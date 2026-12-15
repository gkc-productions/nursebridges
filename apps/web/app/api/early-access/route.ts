import { NextResponse } from "next/server";
import { accessRequestEndpoint, forwardEarlyAccess, validateEarlyAccess } from "../../../lib/earlyAccess";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Please check your details and try again." }, { status: 400 });
  }

  const validation = validateEarlyAccess(body);
  if (!validation.ok) {
    return NextResponse.json(
      { ok: false, message: "Please check the highlighted fields and try again.", errors: validation.errors },
      { status: 400 }
    );
  }

  const result = await forwardEarlyAccess(validation.payload, { endpoint: accessRequestEndpoint() });
  return NextResponse.json(result.body, { status: result.status });
}

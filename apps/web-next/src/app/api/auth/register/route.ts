import { NextRequest, NextResponse } from "next/server";
import { forwardToRust, isResponse, requestBody, requireSameOrigin } from "@/lib/rust-api";
import { createSessionResponse } from "@/lib/session-response";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const body = await requestBody(request);
  if (isResponse(body)) return body;
  let signupCode: string;
  try {
    const parsed: unknown = JSON.parse(body);
    signupCode = typeof parsed === "object" && parsed !== null && "signup_code" in parsed
      ? String(parsed.signup_code)
      : "";
  } catch {
    return NextResponse.json({ detail: "Request body must be valid JSON." }, { status: 400 });
  }

  const upstream = await forwardToRust("/api/auth/register", {
    method: "POST",
    body,
    signupCode
  });
  return createSessionResponse(upstream, 201);
}

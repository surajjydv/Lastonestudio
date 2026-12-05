import { NextRequest, NextResponse } from "next/server";
import { forwardToRust, isResponse, requestBody, requireSameOrigin } from "@/lib/rust-api";
import { createSessionResponse } from "@/lib/session-response";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const body = await requestBody(request);
  if (isResponse(body)) return body;
  const upstream = await forwardToRust("/api/auth/login", { method: "POST", body });
  return createSessionResponse(upstream);
}

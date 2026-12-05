import { NextRequest } from "next/server";
import { forwardToRust, getSessionToken, isResponse, requestBody, requireSameOrigin } from "@/lib/rust-api";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const token = getSessionToken(request);
  if (!token) return Response.json({ detail: "Sign-in is required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const body = await requestBody(request);
  if (isResponse(body)) return body;
  return forwardToRust("/api/ai/curriculum/draft", { method: "POST", body, token });
}

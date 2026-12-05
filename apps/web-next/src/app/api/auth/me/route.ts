import { NextRequest } from "next/server";
import { forwardToRust, getSessionToken } from "@/lib/rust-api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const token = getSessionToken(request);
  if (!token) {
    return Response.json({ detail: "Sign-in is required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return forwardToRust("/api/auth/me", { method: "GET", token });
}

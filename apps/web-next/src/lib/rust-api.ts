import { NextRequest, NextResponse } from "next/server";

const MAX_BODY_BYTES = 64 * 1024;

export function requireSameOrigin(request: NextRequest): NextResponse | null {
  const origin = request.headers.get("origin");
  if (!origin) {
    return NextResponse.json({ detail: "Origin header is required." }, { status: 403 });
  }
  try {
    if (new URL(origin).origin !== request.nextUrl.origin) {
      return NextResponse.json({ detail: "Cross-origin requests are not allowed." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ detail: "Origin header is invalid." }, { status: 403 });
  }
  return null;
}

export async function forwardToRust(
  path: string,
  options: { method: "GET" | "POST"; body?: string; token?: string; signupCode?: string }
): Promise<Response> {
  const apiUrl = process.env.RUST_API_URL;
  if (!apiUrl) {
    return NextResponse.json({ detail: "Rust API is not configured." }, { status: 503 });
  }
  if (options.body && Buffer.byteLength(options.body, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ detail: "Request body is too large." }, { status: 413 });
  }

  const headers = new Headers();
  if (options.body) headers.set("Content-Type", "application/json");
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (options.signupCode) headers.set("x-student-signup-code", options.signupCode);

  try {
    const upstream = await fetch(`${apiUrl.replace(/\/+$/, "")}${path}`, {
      method: options.method,
      headers,
      body: options.body,
      cache: "no-store",
      signal: AbortSignal.timeout(100_000)
    });
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store"
      }
    });
  } catch {
    return NextResponse.json({ detail: "Rust API service is unavailable." }, { status: 503 });
  }
}

export async function requestBody(request: NextRequest): Promise<string | NextResponse> {
  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ detail: "Request body is too large." }, { status: 413 });
  }
  try {
    JSON.parse(body);
    return body;
  } catch {
    return NextResponse.json({ detail: "Request body must be valid JSON." }, { status: 400 });
  }
}

export function getSessionToken(request: NextRequest): string | undefined {
  return request.cookies.get("lastone_session")?.value;
}

export function isResponse(value: string | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

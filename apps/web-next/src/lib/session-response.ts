import { NextResponse } from "next/server";

type AuthUser = { id: string; email: string; role: "OWNER" | "ADMIN" | "STUDENT" };

function isAuthResponse(value: unknown): value is { token: string; user: AuthUser } {
  if (typeof value !== "object" || value === null || !("token" in value) || !("user" in value)) {
    return false;
  }
  const { token, user } = value;
  return typeof token === "string"
    && typeof user === "object"
    && user !== null
    && "id" in user
    && "email" in user
    && "role" in user
    && typeof user.id === "string"
    && typeof user.email === "string"
    && ["OWNER", "ADMIN", "STUDENT"].includes(String(user.role));
}

export async function createSessionResponse(upstream: Response, status = 200): Promise<Response> {
  if (!upstream.ok) {
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
    });
  }

  let data: unknown;
  try {
    data = await upstream.json();
  } catch {
    return NextResponse.json(
      { detail: "Authentication service returned an invalid response." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (!isAuthResponse(data)) {
    return NextResponse.json(
      { detail: "Authentication service returned an invalid response." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }

  const response = NextResponse.json({ user: data.user }, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
  response.cookies.set("lastone_session", data.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60
  });
  return response;
}

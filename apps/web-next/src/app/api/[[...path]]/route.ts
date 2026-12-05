import { NextRequest, NextResponse } from "next/server";

const BODY_LIMIT = 2 * 1024 * 1024;
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

async function proxyLegacyApi(request: NextRequest, path: string[]) {
  if (!ALLOWED_METHODS.has(request.method)) {
    return NextResponse.json({ error: "Method not allowed." }, { status: 405 });
  }
  if (path.some((part) => part === "." || part === ".." || part.includes("\0"))) {
    return NextResponse.json({ error: "Invalid API path." }, { status: 400 });
  }

  const legacyApiUrl = process.env.LEGACY_API_URL;
  if (!legacyApiUrl) {
    return NextResponse.json({ error: "Legacy API is not configured." }, { status: 503 });
  }

  let body: ArrayBuffer | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = await request.arrayBuffer();
    if (body.byteLength > BODY_LIMIT) {
      return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    }
  }

  const headers = new Headers();
  for (const name of ["content-type", "cookie", "origin", "x-forwarded-for", "x-requested-with"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const apiPath = path[0] === "legacy" ? path.slice(1) : path;
    if (apiPath.length === 0) {
      return NextResponse.json({ error: "API route not found." }, { status: 404 });
    }
    const encodedPath = apiPath.map((part) => encodeURIComponent(part)).join("/");
    const query = request.nextUrl.search;
    const upstream = await fetch(
      `${legacyApiUrl.replace(/\/+$/, "")}/api/${encodedPath}${query}`,
      {
        method: request.method,
        headers,
        body,
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(30_000)
      }
    );
    const responseHeaders = new Headers();
    for (const name of ["content-type", "cache-control", "location"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    responseHeaders.set("Cache-Control", "no-store");
    const cookieHeaders = upstream.headers.getSetCookie?.() ?? [];
    for (const cookie of cookieHeaders) responseHeaders.append("Set-Cookie", cookie);

    return new Response(
      request.method === "HEAD" || upstream.status === 204 || upstream.status === 304
        ? null
        : await upstream.arrayBuffer(),
      { status: upstream.status, headers: responseHeaders }
    );
  } catch {
    return NextResponse.json({ error: "Legacy API service is unavailable." }, { status: 503 });
  }
}

type RouteContext = { params: Promise<{ path?: string[] }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  return proxyLegacyApi(request, (await params).path ?? []);
}

export async function HEAD(request: NextRequest, { params }: RouteContext) {
  return proxyLegacyApi(request, (await params).path ?? []);
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  return proxyLegacyApi(request, (await params).path ?? []);
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  return proxyLegacyApi(request, (await params).path ?? []);
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  return proxyLegacyApi(request, (await params).path ?? []);
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  return proxyLegacyApi(request, (await params).path ?? []);
}

export async function OPTIONS(request: NextRequest, { params }: RouteContext) {
  return proxyLegacyApi(request, (await params).path ?? []);
}

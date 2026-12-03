import { NextResponse, type NextRequest } from "next/server";

const apiUrl = process.env.API_URL;
const sharedSecret = process.env.PROXY_SHARED_SECRET;

export function proxy(request: NextRequest) {
  if (!apiUrl) {
    return new NextResponse("API_URL is not set", { status: 500 });
  }

  const target = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, apiUrl);

  const headers = new Headers(request.headers);
  // Always overwrite: a client must never be able to send its own value.
  if (sharedSecret) {
    headers.set("x-promptly-proxy", sharedSecret);
  } else {
    headers.delete("x-promptly-proxy");
  }

  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: "/api/:path*" };

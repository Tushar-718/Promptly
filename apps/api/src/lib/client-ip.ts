import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export const PROXY_SECRET_HEADER = "x-promptly-proxy";

type ResolveInput = {
  expectedSecret: string | undefined;
  receivedSecret: string | undefined;
  vercelForwardedFor: string | undefined;
  fallbackIp: string | undefined;
};

function secretMatches(expected: string | undefined, received: string | undefined) {
  if (!expected || !received) return false;

  const a = Buffer.from(received);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

// The Vercel header is trusted ONLY when the request proves it came through
// our Next.js proxy (shared secret). Direct calls fall back to Express's req.ip.
export function resolveClientIp(input: ResolveInput): string | undefined {
  if (secretMatches(input.expectedSecret, input.receivedSecret)) {
    const candidate = input.vercelForwardedFor?.split(",")[0]?.trim();

    if (candidate && isIP(candidate)) {
      return candidate;
    }
  }

  return input.fallbackIp;
}

import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";

const baseOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
};

const UNIT_MS: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

// "15m" -> 900000. The format is already checked in env.ts
function ttlToMs(ttl: string): number {
  return Number(ttl.slice(0, -1)) * UNIT_MS[ttl.slice(-1)]!;
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie("access_token", accessToken, {
    ...baseOptions,
    path: "/",
    maxAge: ttlToMs(env.ACCESS_TOKEN_TTL),
  });

  res.cookie("refresh_token", refreshToken, {
    ...baseOptions,
    path: "/api/v1/auth",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * UNIT_MS.d!,
  });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie("access_token", {
    ...baseOptions,
    path: "/",
  });

  res.clearCookie("refresh_token", {
    ...baseOptions,
    path: "/api/v1/auth",
  });
}

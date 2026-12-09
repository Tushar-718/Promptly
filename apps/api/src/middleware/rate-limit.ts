import type { NextFunction, Request, Response } from "express";

import { LIMITS } from "@promptly/shared";
import { redis } from "../lib/redis.js";
import { AppError } from "../lib/errors.js";

type RateLimitOptions = {
  name: string;
  limit: number;
  windowSeconds: number;
  identify: (req: Request) => string;
};

export function rateLimit({ name, limit, windowSeconds, identify }: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const identifier = identify(req);
    const key = `rl:${name}:${identifier}`;

    const results = await redis.multi().incr(key).expire(key, windowSeconds, "NX").ttl(key).exec();

    if (!results || results.some(([error]) => error)) {
      throw new Error("Redis rate limit transaction failed");
    }

    const count = Number(results[0]?.[1]);
    const ttl = Number(results[2]?.[1]);

    if (!Number.isFinite(count) || !Number.isFinite(ttl) || ttl < 0) {
      throw new Error("Invalid Redis rate limit response");
    }

    const remaining = Math.max(0, limit - count);

    res.setHeader("X-RateLimit-Limit", limit);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", ttl);

    if (count > limit) {
      res.setHeader("Retry-After", ttl);

      throw new AppError(429, "RATE_LIMITED", "Too many requests. Please try again later.");
    }

    next();
  };
}

export const authRateLimit = rateLimit({
  name: "auth",
  limit: LIMITS.AUTH_RATE_LIMIT,
  windowSeconds: LIMITS.AUTH_RATE_WINDOW_SECONDS,
  identify: (req) => {
    if (!req.clientIp) {
      throw new AppError(500, "INTERNAL_ERROR", "Unable to identify client IP");
    }

    return req.clientIp;
  },
});

export const uploadRateLimit = rateLimit({
  name: "upload",
  limit: LIMITS.UPLOAD_RATE_LIMIT,
  windowSeconds: LIMITS.UPLOAD_RATE_WINDOW_SECONDS,
  identify: (req) => {
    if (!req.user) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    return req.user.id;
  },
});

export const documentUploadRateLimit = rateLimit({
  name: "doc-upload",
  limit: LIMITS.DOCUMENT_UPLOAD_RATE_LIMIT,
  windowSeconds: LIMITS.UPLOAD_RATE_WINDOW_SECONDS,
  identify: (req) => {
    if (!req.user) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    return req.user.id;
  },
});

export const aiRateLimit = rateLimit({
  name: "ai",
  limit: LIMITS.AI_RATE_LIMIT,
  windowSeconds: LIMITS.AI_RATE_WINDOW_SECONDS,
  identify: (req) => {
    if (!req.user) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    return req.user.id;
  },
});

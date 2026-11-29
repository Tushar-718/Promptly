import type { NextFunction, Request, Response } from "express";

import { AppError } from "../lib/errors.js";
import { verifyAccessToken } from "../lib/tokens.js";

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  // 1. Try Authorization header first.
  const authorization = req.get("authorization");

  let token: string | undefined;

  if (authorization?.startsWith("Bearer ")) {
    token = authorization.slice(7).trim();
  } else {
    // 2. Otherwise, fall back to the access-token cookie.
    token = req.cookies?.access_token;
  }

  // 3. Reject if no token is available.
  if (!token) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  // 4. Verify JWT and attach authenticated identity.
  try {
    const { userId, role } = verifyAccessToken(token);

    req.user = {
      id: userId,
      role,
    };

    next();
  } catch {
    // JWT errors and Zod payload errors must not become HTTP 500.
    next(new AppError(401, "UNAUTHENTICATED", "Invalid or expired access token"));
  }
}

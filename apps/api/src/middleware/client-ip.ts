import type { NextFunction, Request, Response } from "express";

import { env } from "../config/env.js";
import { PROXY_SECRET_HEADER, resolveClientIp } from "../lib/client-ip.js";

export function clientIp(req: Request, _res: Response, next: NextFunction) {
  req.clientIp = resolveClientIp({
    expectedSecret: env.PROXY_SHARED_SECRET,
    receivedSecret: req.get(PROXY_SECRET_HEADER),
    vercelForwardedFor: req.get("x-vercel-forwarded-for"),
    fallbackIp: req.ip,
  });

  next();
}

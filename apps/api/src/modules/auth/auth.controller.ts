import type { Request, Response } from "express";
import { register } from "./auth.service.js";
import { login } from "./auth.service.js";
import { setAuthCookies } from "../../lib/cookies.js";
import { AppError } from "../../lib/errors.js";
import { getUserById } from "../users/users.service.js";

export async function registerController(req: Request, res: Response) {
  const user = await register(req.body);

  return res.status(201).json({ user });
}

export async function loginController(req: Request, res: Response) {
  const result = await login(req.body, {
    userAgent: req.get("user-agent"),
    ip: req.ip,
  });

  setAuthCookies(res, result.accessToken, result.refreshToken);

  return res.status(200).json({
    user: result.user,
  });
}

export async function meController(req: Request, res: Response) {
  if (!req.user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  const user = await getUserById(req.user.id);

  return res.status(200).json({ user });
}

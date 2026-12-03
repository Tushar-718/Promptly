import type { Request, Response } from "express";
import { logout, register } from "./auth.service.js";
import { login } from "./auth.service.js";
import { clearAuthCookies, setAuthCookies } from "../../lib/cookies.js";
import { AppError } from "../../lib/errors.js";
import { getUserById } from "../users/users.service.js";
import { refreshSession } from "./refresh.service.js";

export async function registerController(req: Request, res: Response) {
  const user = await register(req.body);

  return res.status(201).json({ user });
}

export async function loginController(req: Request, res: Response) {
  const result = await login(req.body, {
    userAgent: req.get("user-agent"),
    ip: req.clientIp,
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

export async function refreshController(req: Request, res: Response) {
  const refreshToken = req.cookies?.refresh_token;

  if (!refreshToken) {
    throw new AppError(401, "UNAUTHENTICATED", "Invalid refresh token");
  }

  const result = await refreshSession(refreshToken, {
    userAgent: req.get("user-agent"),
    ip: req.clientIp,
  });

  setAuthCookies(res, result.accessToken, result.refreshToken);

  return res.status(204).end();
}

export async function logoutController(req: Request, res: Response) {
  const refreshToken = req.cookies?.refresh_token;

  if (refreshToken) {
    await logout(refreshToken);
  }

  clearAuthCookies(res);

  return res.status(204).end();
}

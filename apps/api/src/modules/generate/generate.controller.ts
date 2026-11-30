import type { Request, Response } from "express";
import type { GenerateInput } from "@promptly/shared";

import { AppError } from "../../lib/errors.js";
import { generateText } from "./generate.service.js";

export async function generateController(req: Request, res: Response) {
  if (!req.user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  const result = await generateText(req.user.id, req.body as GenerateInput);

  return res.status(200).json(result);
}

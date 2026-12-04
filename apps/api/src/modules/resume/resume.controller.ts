import type { Request, Response } from "express";
import type { ReviewResumeInput } from "@promptly/shared";

import { AppError } from "../../lib/errors.js";
import { extractResumeText } from "./extract.service.js";
import { reviewResume } from "./review.service.js";

export async function extractResumeController(req: Request, res: Response) {
  if (!req.file) {
    throw new AppError(400, "VALIDATION_ERROR", "Attach a PDF or text file in the 'file' field");
  }

  const result = await extractResumeText(req.file);

  // Lengths only: never log the file name or the text.
  req.log.info(
    { fileBytes: req.file.size, pageCount: result.pageCount, textLength: result.text.length },
    "Resume text extracted",
  );

  return res.status(200).json(result);
}

export async function reviewResumeController(req: Request, res: Response) {
  if (!req.user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  const result = await reviewResume(req.user.id, req.body as ReviewResumeInput);

  return res.status(200).json(result);
}

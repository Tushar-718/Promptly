import { Router } from "express";
import { reviewResumeSchema } from "@promptly/shared";

import { authenticate } from "../../middleware/authenticate.js";
import { aiRateLimit, uploadRateLimit } from "../../middleware/rate-limit.js";
import { uploadSingleFile } from "../../middleware/upload.js";
import { validateBody } from "../../middleware/validate.js";
import { extractResumeController, reviewResumeController } from "./resume.controller.js";

export const resumeRouter = Router();

// Order matters: sign-in and rate limit run BEFORE multer, so an anonymous
// caller can never make the server buffer a 5 MB upload.
resumeRouter.post("/extract", authenticate, uploadRateLimit, uploadSingleFile, extractResumeController);

// The review calls the AI provider, so it shares the AI limit (20 per hour per user).
resumeRouter.post("/review", authenticate, aiRateLimit, validateBody(reviewResumeSchema), reviewResumeController);

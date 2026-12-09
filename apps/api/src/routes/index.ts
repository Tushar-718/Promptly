import { Router } from "express";

import { authRouter } from "../modules/auth/auth.routes.js";
import { healthRouter } from "../modules/health/health.routes.js";
import { generateRouter } from "../modules/generate/generate.routes.js";
import { resumeRouter } from "../modules/resume/resume.routes.js";
import { documentsRouter } from "../modules/documents/documents.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/generate", generateRouter);
apiRouter.use("/resume", resumeRouter);
apiRouter.use("/documents", documentsRouter);

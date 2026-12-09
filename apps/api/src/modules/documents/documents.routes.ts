import { Router } from "express";
import { askDocumentSchema, documentIdParamsSchema } from "@promptly/shared";

import { authenticate } from "../../middleware/authenticate.js";
import { aiRateLimit, documentUploadRateLimit } from "../../middleware/rate-limit.js";
import { uploadSingleFile } from "../../middleware/upload.js";
import { validateBody, validateParams } from "../../middleware/validate.js";
import {
  askDocumentController,
  deleteDocumentController,
  getDocumentController,
  listDocumentsController,
  uploadDocumentController,
} from "./documents.controller.js";

export const documentsRouter = Router();

documentsRouter.use(authenticate);

// Sign-in and the rate limit run BEFORE multer, so a caller who is not allowed can never make the server buffer a file.
documentsRouter.post("/", documentUploadRateLimit, uploadSingleFile, uploadDocumentController);
documentsRouter.get("/", listDocumentsController);
documentsRouter.get("/:id", validateParams(documentIdParamsSchema), getDocumentController);
documentsRouter.delete("/:id", validateParams(documentIdParamsSchema), deleteDocumentController);

// A question calls the AI provider twice (embedding and answer), so it shares the AI limit.
documentsRouter.post(
  "/:id/questions",
  aiRateLimit,
  validateParams(documentIdParamsSchema),
  validateBody(askDocumentSchema),
  askDocumentController,
);

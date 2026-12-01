import { Router } from "express";
import { generateSchema } from "@promptly/shared";

import { authenticate } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import { generateController } from "./generate.controller.js";
import { aiRateLimit } from "../../middleware/rate-limit.js";

export const generateRouter = Router();

generateRouter.post("/", authenticate, aiRateLimit, validateBody(generateSchema), generateController);

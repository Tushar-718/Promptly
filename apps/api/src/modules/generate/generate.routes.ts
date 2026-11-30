import { Router } from "express";
import { generateSchema } from "@promptly/shared";

import { authenticate } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import { generateController } from "./generate.controller.js";

export const generateRouter = Router();

generateRouter.post("/", authenticate, validateBody(generateSchema), generateController);

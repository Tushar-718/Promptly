import { Router } from "express";
import { loginSchema } from "@promptly/shared";
import { loginController, logoutController, meController, refreshController } from "./auth.controller.js";
import { registerSchema } from "@promptly/shared";
import { validateBody } from "../../middleware/validate.js";
import { registerController } from "./auth.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authRateLimit } from "../../middleware/rate-limit.js";

export const authRouter = Router();

authRouter.post("/register", authRateLimit, validateBody(registerSchema), registerController);
authRouter.post("/login", authRateLimit, validateBody(loginSchema), loginController);
authRouter.get("/me", authenticate, meController);
authRouter.post("/refresh", refreshController);
authRouter.post("/logout", logoutController);

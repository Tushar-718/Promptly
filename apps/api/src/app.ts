import express from "express";
import helmet from "helmet";

import { requestId } from "./middleware/request-id.js";
import { httpLogger } from "./middleware/http-logger.js";
import { notFound } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";
import { apiRouter } from "./routes/index.js";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { clientIp } from "./middleware/client-ip.js";

export const app = express();

// How many proxies sit in front of us (0 = none). Needed for the real client IP.
app.set("trust proxy", env.TRUST_PROXY_HOPS);

// Middleware
app.use(requestId);
app.use(httpLogger);
app.use(clientIp);
app.use(helmet());
app.use(express.json());
app.use(cookieParser());

// All API routes
app.use("/api/v1", apiRouter);

app.use(notFound);
app.use(errorHandler);

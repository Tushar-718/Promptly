import { Redis } from "ioredis";

import { env } from "../config/env.js";
import { logger } from "./logger.js";

export const redis = new Redis(env.REDIS_URL, {
  // Limit how long requests wait when Redis is having problems
  maxRetriesPerRequest: 1,
  commandTimeout: 2000,
});

// Log only the code and message. The full error can carry the command's arguments,
// such as key names and stored values.
redis.on("error", (err: Error & { code?: string }) => {
  logger.error({ code: err.code, reason: err.message }, "redis connection error");
});

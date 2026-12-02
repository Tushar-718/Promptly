import { app } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./db/client.js";
import { logger } from "./lib/logger.js";
import { redis } from "./lib/redis.js";

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "Server is running");
});

// Render stops the old instance with SIGTERM during a deploy.
function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down");

  // Stop taking new connections and let running requests finish.
  server.close(async () => {
    await Promise.allSettled([pool.end(), redis.quit()]);
    process.exit(0);
  });

  // Don't wait forever: an AI request can take about a minute.
  setTimeout(() => process.exit(1), 25_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

import { sql } from "drizzle-orm";
import { Router } from "express";
import { db } from "../../db/client.js";
import { redis } from "../../lib/redis.js";

export const healthRouter = Router();

healthRouter.get("/", async (req, res) => {
  const [dbResult, redisResult] = await Promise.allSettled([db.execute(sql`select 1`), redis.ping()]);

  if (dbResult.status === "rejected") {
    req.log.error({ err: dbResult.reason }, "database health check failed");
  }
  if (redisResult.status === "rejected") {
    req.log.error({ reason: (redisResult.reason as Error).message }, "redis health check failed");
  }

  const dbOk = dbResult.status === "fulfilled";
  const redisOk = redisResult.status === "fulfilled";
  const ok = dbOk && redisOk;

  res.status(ok ? 200 : 503).json({ ok, db: dbOk, redis: redisOk });
});

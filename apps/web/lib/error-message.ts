import { ApiError } from "@/lib/api-client";

// The API already writes friendly messages. Only the rate limit needs the waiting time added.
export function describeError(error: Error) {
  if (error instanceof ApiError && error.code === "RATE_LIMITED" && error.retryAfterSeconds) {
    const minutes = Math.ceil(error.retryAfterSeconds / 60);

    return `You've reached the limit of AI requests. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`;
  }

  return error.message;
}

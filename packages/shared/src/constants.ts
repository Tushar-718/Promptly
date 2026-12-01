export const LIMITS = {
  MAX_INPUT_CHARS: 10_000,
  AUTH_RATE_LIMIT: 10,
  AUTH_RATE_WINDOW_SECONDS: 15 * 60,

  AI_RATE_LIMIT: 20,
  AI_RATE_WINDOW_SECONDS: 60 * 60,
} as const;

export const TONES = ["formal", "casual", "professional", "friendly"] as const;
export const SUMMARY_LENGTHS = ["short", "medium", "long"] as const;
export const SUMMARY_FORMATS = ["paragraph", "bullets"] as const;
export const LANGUAGES = ["en", "hi"] as const;

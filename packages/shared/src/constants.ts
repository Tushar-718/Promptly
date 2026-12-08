export const LIMITS = {
  MAX_INPUT_CHARS: 10_000,
  AUTH_RATE_LIMIT: 10,
  AUTH_RATE_WINDOW_SECONDS: 15 * 60,

  AI_RATE_LIMIT: 20,
  AI_RATE_WINDOW_SECONDS: 60 * 60,

  MIN_RESUME_CHARS: 200,
  MAX_RESUME_CHARS: 15_000,
  MIN_JOB_DESCRIPTION_CHARS: 50,
  MAX_JOB_DESCRIPTION_CHARS: 10_000,
  MAX_RESUME_FILE_BYTES: 4 * 1024 * 1024,
  MAX_RESUME_PAGES: 5,

  UPLOAD_RATE_LIMIT: 30,
  UPLOAD_RATE_WINDOW_SECONDS: 60 * 60,
  MAX_DOCUMENTS_PER_USER: 5,
  MIN_DOCUMENT_CHARS: 200,
  MAX_DOCUMENT_CHARS: 200_000,
  MAX_DOCUMENT_PAGES: 150,
} as const;

export const TONES = ["formal", "casual", "professional", "friendly"] as const;
export const SUMMARY_LENGTHS = ["short", "medium", "long"] as const;
export const SUMMARY_FORMATS = ["paragraph", "bullets"] as const;
export const LANGUAGES = ["en", "hi"] as const;

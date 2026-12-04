const API_BASE = "/api/v1";
const REFRESH_LOCK = "promptly:refresh";

// A 401 from these never means "your access token expired", so don't refresh.
const NO_REFRESH_PATHS = new Set(["/auth/register", "/auth/login", "/auth/refresh", "/auth/logout"]);

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

async function send(path: string, { method = "GET", body, signal }: RequestOptions) {
  // A file upload is sent as it is: the browser adds its own multipart Content-Type.
  const isFormData = body instanceof FormData;

  try {
    return await fetch(`${API_BASE}${path}`, {
      method,
      signal,
      headers: body === undefined || isFormData ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch (error) {
    // The caller cancelled on purpose: pass that through unchanged.
    if (signal?.aborted) throw error;

    throw new ApiError(0, "NETWORK_ERROR", "Can't reach the server. Check your connection and try again.");
  }
}

async function toApiError(response: Response) {
  // A proxy or a sleeping server may answer with text or HTML instead of our JSON.
  const data = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;

  const retryAfter = Number(response.headers.get("retry-after"));

  return new ApiError(
    response.status,
    data?.error?.code ?? "INTERNAL_ERROR",
    data?.error?.message ??
      (response.status === 413 ? "The upload is too large for the server." : "Something went wrong. Please try again."),
    retryAfter > 0 ? retryAfter : undefined,
  );
}

async function requestRefresh() {
  const response = await send("/auth/refresh", { method: "POST" });

  if (!response.ok) throw await toApiError(response);
}

// Makes tabs take turns, so each refresh sends the newest cookie.
async function refreshWithTabLock() {
  // Web Locks only exist on HTTPS and localhost.
  if (!navigator.locks) return requestRefresh();

  await navigator.locks.request(REFRESH_LOCK, requestRefresh);
}

let refreshInFlight: Promise<void> | null = null;

// Single-flight: every caller in this tab waits for the same refresh.
function refreshSession() {
  refreshInFlight ??= refreshWithTabLock().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response = await send(path, options);

  if (response.status === 401 && !NO_REFRESH_PATHS.has(path)) {
    // If the session is over, this throws an ApiError with status 401.
    await refreshSession();

    // Retry once only, so there can be no endless loop.
    response = await send(path, options);
  }

  if (!response.ok) throw await toApiError(response);

  if (response.status === 204) return undefined as T;

  return (await response.json().catch(() => {
    throw new ApiError(response.status, "INTERNAL_ERROR", "The server sent an unreadable response.");
  })) as T;
}

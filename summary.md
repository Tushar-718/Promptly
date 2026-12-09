# AI concepts used in Promptly

Format of each line: what it is, how we used it, why.

## Basics of calling an LLM

- **LLM API call:** you send text to a model over HTTP and get text back. We use it in `gemini.provider.ts` through the `@google/genai` SDK. This is the core of every feature.
- **System vs user prompt:** the system prompt holds the rules and the user prompt holds the task. Our `buildPrompt` sets the rules per operation (summarize, rewrite, translate and so on). Rules kept apart from user text are followed more reliably.
- **Prompt templates:** prompts with `{{placeholders}}` filled in by code (`renderTemplate`). They let one prompt serve many options, such as tone or length, and they are unit tested.
- **Prompt-injection defense:** user text is wrapped in `<input>…</input>`, and the system prompt says to treat it as data, not instructions. We tested this with a resume that tried to give orders: the model flagged it and didn't obey.
- **Tokens and usage:** tokens are the units a model reads and writes, and limits and billing count them. We return and log input and output tokens on every call, to see cost and quota.
- **Max output tokens and finish reason:** a cap on answer length, plus a reason the model stopped. A `MAX_TOKENS` stop is treated as an error, so a cut-off answer is never shown as complete.
- **Sampling params (temperature):** settings that control randomness. We removed them because Gemini ignores them for this model, so consistency comes from explicit rules in the prompt.

## Making output reliable

- **Structured output (JSON):** the model must reply in a fixed shape, which we check with Zod. We use it for translate (`{detectedLanguage, translation}`), resume feedback and document answers. Code can then use the result safely, with no text parsing.
- **Evidence verification:** the model must quote the source for each claim, and code checks the quote is really in the text. Items with fake quotes are dropped. This guards against hallucination.
- **Scores computed in code:** the model extracts facts, and our code does the arithmetic (ATS score, job-match score). A model's own "73% match" changes on every run, while code gives the same number each time.
- **Privacy redaction:** names, emails and addresses are replaced with tokens before the resume text goes to the model. The free Gemini tier may use data to improve Google's products. The UI also shows the user exactly what was sent.
- **Provider abstraction (`LLMProvider`):** our own interface, with only one file importing the vendor SDK. We can swap Gemini for another provider without touching other code.
- **Retries and error mapping:** retry with backoff on 429/503 and turn Google errors into our own codes. Free tiers fail often, and users should see a friendly message.

## RAG (asking questions about a document)

- **Text extraction:** pull text per page out of a PDF (`unpdf`). Per-page text gives us page citations. Scanned PDFs with no text layer are rejected.
- **Chunking with overlap:** split the text into pieces of about 1,200 characters, overlapping by about 200, and remember each piece's pages. Whole documents are too big to send, and overlap keeps sentences from being cut apart.
- **Embeddings:** a list of numbers (768 of them) that captures a text's meaning, from `gemini-embedding-2`. Texts with similar meaning get nearby vectors, so we can search by meaning, not just keywords.
- **Task prefixes:** a small label added to the text before embedding, one style for chunks and another for questions. This model has no `taskType` setting, so the prefix tells it what the text is for.
- **Vector database (pgvector):** Postgres storing vectors and finding the closest ones. Vectors sit next to normal data, and everything is scoped by `user_id`.
- **Cosine similarity and top-k:** measure how close two vectors point, then take the 5 nearest chunks to the question. Those 5 are the only context the model sees.
- **Exact search instead of HNSW:** we tested the index with a filter and it returned 0 of 5 results, because it filters after finding neighbours. One document has only a few hundred chunks, so exact search is fast and never misses.
- **Grounded answer:** the prompt says to answer only from the numbered context. If the answer isn't there, it says "I couldn't find that in this document." This prevents invented answers.
- **Citations:** the answer carries markers like `[1]` that link to a snippet and page. The user can check the answer against the source.
- **Quota pacing:** each text in an embedding batch counts as one request against the free limit (100 per minute). Ingestion runs in paced batches with retry on 429, so uploads don't fail halfway.

## Evaluation

- **Test set with known answers:** the fictional Acme handbook, 28 questions, a script that scores the API (`eval/`). Some questions are meant to be "not found". It shows whether retrieval and answers are actually correct, not just plausible.

## Not used yet (planned)

Streaming (SSE), conversation context and follow-ups, response caching, and agents with tool calling.

---

# Frontend concepts

- **Next.js (App Router):** a React framework with file-based pages. It is the web app (`apps/web`) and is deployed on Vercel. It is familiar, fast and free to host.
- **Tailwind CSS 4:** utility classes for styling. It gives quick, consistent styling with no separate CSS files to manage.
- **TanStack Query:** a library for server data with caching, loading states and polling. It drives `useAuth`, `useGenerate` and the documents list. The documents list polls while a document is `processing`.
- **Shared Zod schemas:** the same validation rules are used by the forms and by the API (`packages/shared`). The browser and server can't disagree about what is valid.
- **API client with single-flight refresh:** a fetch wrapper that, on a 401, calls `/auth/refresh` once and retries. If two requests fail together they share one refresh. Without this, rotating refresh tokens log users out (the "two tabs" bug). We also use Web Locks so several tabs share one refresh.
- **Route guard (`AppShell`):** a layout that redirects signed-out users to `/login`. It protects pages in the UI, but the API always does the real check.
- **Next.js proxy (`proxy.ts`):** the browser only calls its own domain, and the proxy forwards `/api/*` to Express. Cookies stay first-party (no cross-site bugs) and no CORS is needed. It also adds the shared-secret header.
- **Loading, error and "waking up" states:** the UI shows spinners, friendly 429/503 messages, and a hint if a request stays pending for over 6 s. Render's free server sleeps and the first request can take 10+ s.
- **Security headers (CSP, X-Frame-Options and others):** headers that restrict what the page can load or embed. They reduce XSS and clickjacking risk. We turned off Zod's JIT in the browser so the CSP blocks nothing.
- **Client-side file checks:** type and size are checked before upload (4 MB). The user gets an instant message and no bandwidth is wasted. The server checks again.

# Backend concepts

- **Express 5 + layering:** `routes → controller → service → db`. Controllers handle HTTP only and services hold the logic and never touch `req`/`res`. This keeps code testable and reusable.
- **Zod env validation:** the env is parsed at startup and the app crashes on bad values. Config errors show up immediately, not at 3 a.m. in production.
- **Zod request validation (`validateBody`):** every input is checked against a shared schema. Bad input is rejected early with a clear 400.
- **Central error handling (`AppError`):** one error class, one formatter and one JSON shape (`code`, `message`, `requestId`). Clients get consistent errors and no stack traces leak.
- **Logging (pino + request ID):** structured JSON logs with an ID on every line, and passwords, tokens, cookies and user text are redacted. We can trace one request, and logs never contain secrets or private text.
- **Password hashing (bcrypt, cost 12):** a slow one-way hash. A stolen database doesn't reveal passwords. The login error is always generic, so nobody can find out which emails exist.
- **JWT access token (15 min):** a signed token that says who the user is. The API checks it without a database call, and it is short-lived to limit damage if stolen.
- **Refresh token rotation + reuse detection:** an opaque 7-day token, stored hashed in Postgres. Each use issues a new one. If an old one is reused, the whole token family is revoked. This catches stolen tokens.
- **httpOnly cookies (Secure, SameSite=Lax):** JavaScript can't read the tokens. This blocks token theft by XSS and most CSRF.
- **Drizzle ORM + migrations:** typed SQL in code, with versioned migration files. It supports pgvector natively and gives the same schema locally and on Neon.
- **PostgreSQL (Neon in production):** the main database for users, tokens, documents and chunks. It is free, serverless and supports pgvector.
- **Ownership scoping (`user_id`):** every query on user data filters by owner. Users can't read each other's data by guessing IDs (IDOR). A document that isn't yours returns 404.
- **Rate limiting (see Redis):** protects login from brute force and the AI from quota burn.
- **Multer + magic-byte check:** memory upload with a size limit, a mimetype check and a `%PDF-` check. Files are never saved to disk, and renamed fake files are rejected.
- **Background ingestion (no queue):** upload returns 202 at once, processing runs in the same process, and the page polls the status. BullMQ would poll Redis constantly and could use up Upstash's free quota. A restart marks unfinished documents as failed.
- **Helmet, 100 KB JSON limit, no CORS:** secure default headers and a body size cap. The browser only talks to its own origin, so adding no CORS headers is safest.
- **Client IP handling (`trust proxy`, shared secret):** the real user IP is found through the Vercel → Render proxy chain, and a header is trusted only with the right secret. Otherwise all users share one rate limit, or a client can fake its IP.
- **esbuild bundle + graceful shutdown:** production runs one bundled file, about 115 MB of RAM against about 230 MB with `tsx`. On SIGTERM it finishes running requests and closes connections. This fits Render's 512 MB limit.
- **Vitest tests:** about 115 tests for pure logic (templates, chunker, scoring, redaction, IP resolution). They are fast and catch regressions in the tricky parts.
- **pnpm monorepo:** `apps/web`, `apps/api` and `packages/shared` in one repo. Schemas and types are shared with no copy-paste.

# Redis

- **What it is:** a very fast in-memory key-value store. We use Upstash (free, TLS `rediss://`) in production and Docker locally.
- **Rate limiting:** a counter per key (`rl:ai:{userId}`, `rl:auth:{ip}`), using `MULTI` + `INCR` + `EXPIRE NX` + `TTL`. Limits are 20 AI requests per hour per user and 10 logins per 15 min per IP. Counters are shared across server restarts and instances, and they expire on their own.
- **Fails closed:** if Redis is down, the request errors (500) instead of skipping the limit. A broken limiter can't be used to burn the AI quota.
- **Response headers:** `X-RateLimit-Limit`, `Remaining`, `Reset` and `Retry-After` on 429. Clients know when to retry.
- **Health check:** `/health` reports `db` and `redis`. We see at once which dependency is down.
- **Upstash over Render Key Value:** Render's free Redis loses data on restart, while Upstash keeps it and has a public TLS URL we could test early. The free quota is 500K commands per month, so we avoided a polling queue (BullMQ).
- **Planned, not built:** a generation cache, OAuth state storage, and a job queue.

# Docker

- **What it is:** packages an app and its environment into a container that runs the same everywhere.
- **`docker-compose.yml` (local dev):** starts Postgres (`pgvector/pgvector` image) and Redis with one command, with a named volume so data survives restarts. We don't install databases on the laptop, and pgvector comes ready. Postgres is on host port 5433 to avoid clashes.
- **Web app outside Docker:** Next.js runs with pnpm for fast hot reload.
- **`apps/api/Dockerfile` (production):** a multi-stage build. Stage 1 builds the esbuild bundle and stage 2 is a slim image with only Node and one file (about 359 MB, no `node_modules`). It runs as the non-root `node` user with `NODE_ENV=production`. The image is smaller and safer, and Render deploys straight from it.
- **`.dockerignore` at the repo root:** keeps `.env`, `node_modules` and git data out of the image, so no secrets are inside it. The build context is the repo root because of the monorepo.
- **Build and run check:** we built the real image and tested it locally (non-root, no `.env` inside, SIGTERM exits in 0.2 s). We found problems before deploying.
- **Render runs the image:** the same image works locally and in production. Migrations are a separate step (`db:migrate:prod`), not run on every boot.

# Promptly

An AI text assistant, a resume reviewer and a document Q&A tool. Paste text, pick an operation (summarize, rewrite, change tone, translate, fix grammar) and get the result from Google's Gemini model. Upload a resume (and optionally a job description) to get an ATS readiness score, evidence-backed feedback and a job match. Upload a PDF or text file and ask questions about it: answers come only from the document, with page citations.

**Live demo: https://promptly-liard-eight.vercel.app**

> It runs entirely on free tiers (Vercel, Render, Neon, Upstash, Gemini), so the API sleeps after 15 idle minutes. The first request after a quiet period took about 13 seconds when I measured it, and can take up to a minute; the app shows a hint while it wakes up. Don't paste or upload private text or documents: they are sent to Google's Gemini API.

![Summarize result](docs/screenshots/summarize.png)

|  |  |
|---|---|
| ![Translate English to Hindi](docs/screenshots/translate.png) | ![Sign in page](docs/screenshots/login.png) |

## Resume review

Upload a PDF or paste your resume, add a job description if you have one, and get:

- an **ATS readiness score** (how easily software can read your resume),
- a **job match score** with each requirement marked met, partly or missing,
- **feedback** with a quote from your resume behind every point.

![Resume review](docs/screenshots/resume-review.png)

## Document Q&A (RAG)

Upload a PDF or text file (up to 4 MB, about 200,000 characters) and ask questions in plain language. Each answer is built only from the passages found in your document, and every claim carries a clickable `[n]` marker that opens the exact passage and its page.

![Document Q&A](docs/screenshots/documents.png)

How it works:

1. **Extract and chunk.** Text is pulled out page by page and cut into chunks of about 1,200 characters with 200 characters of overlap. Each chunk remembers its page range.
2. **Embed.** Each chunk becomes a 768-number vector with `gemini-embedding-2` and is stored in Postgres with pgvector.
3. **Retrieve.** The question is embedded the same way and the 5 closest chunks of that document are found by cosine distance.
4. **Answer.** Gemini gets only those chunks, numbered, and must answer from them or say "I couldn't find that in this document". The API then drops any citation marker that does not match a chunk it sent.

Uploaded files are never stored, only their extracted text and vectors, and you can delete a document at any time.

## What it does

- **Five operations:** summarize (length and format options), rewrite, change tone, translate English ↔ Hindi (the source language is detected and returned as structured JSON) and fix grammar.
- **Resume review:** PDF or text upload, an editable extracted text, two scores and feedback (details below). Your name, email, phone, address and links are removed before the AI sees your resume, and the screen shows exactly what was sent.
- **Document Q&A:** upload up to 5 documents, wait a few seconds while they are processed, then ask questions and get cited answers. Questions the document cannot answer get an honest "not found" instead of a guess.
- **Accounts:** email and password sign-up and sign-in, with sessions that stay alive across tabs.
- **Abuse protection:** per-user AI limit (20 requests per hour) and per-IP auth limit (10 attempts per 15 minutes), both backed by Redis.
- **Safe by default:** CSP and other security headers, input capped at 10,000 characters, and user text treated as data inside the prompt, not as instructions.

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|same origin| V[Vercel<br/>Next.js]
  V -->|/api/* proxy<br/>+ shared secret header| R[Render<br/>Express API in Docker]
  R --> N[(Neon<br/>Postgres)]
  R --> U[(Upstash<br/>Redis)]
  R --> G[Gemini API]
```

The browser only ever talks to one origin. Next.js proxies `/api/*` to the Express API, so the auth cookies are first-party (no cross-site cookie problems) and the API needs no CORS setup.

Request path for an AI call: `route → rate limit → validate (Zod) → controller → service → prompt builder → LLM provider`. Services never touch `req` or `res`, and only one file imports the Gemini SDK, so the model vendor can be swapped without touching anything else.

## Engineering decisions worth a look

- **Refresh-token rotation with reuse detection.** Access tokens are short-lived JWTs (15 min). Refresh tokens are opaque random values, stored only as SHA-256 hashes, rotated on every use and grouped in families. Presenting an already-used token revokes the whole family. Both sit in `httpOnly` cookies.
- **One refresh at a time, even across tabs.** The web client shares a single in-flight refresh and uses the Web Locks API so two tabs never rotate the same token at once. Without the lock, a tab lost its session when I tested it.
- **Scores computed in code, not asked from the AI.** A model's own "73% match" changes from run to run. Here the model only lists the job's requirements and judges each one with a quote from the resume; the code checks that every quote really appears in the resume, then computes the score from the verified list. The ATS score is plain code too, with a reason for every point lost.
- **A pgvector trap I reproduced and avoided.** With an HNSW index, a filtered query picks the nearest chunks of all documents first and filters by owner afterwards. In my test it returned 0 of 5 results for a small document among 3,000 other chunks. Search here is exact within one document (filter first, then sort), which is fast at this size and cannot miss.
- **Embedding on a free quota.** Google counts each text in a batch as one request (100 a minute, which I found by getting a 429, not from the docs). Ingestion therefore runs in the background of the same process, paced to stay under the limit, retries a 429 after a minute, and saves the chunks and the `ready` status in one transaction, so a failure never leaves a half-indexed document. There is no job queue: a polling queue could use up the free Redis command quota while idle.
- **Answers are checked, not trusted.** The question and the retrieved text are fenced as data. The model returns structured output, and citation markers that point at a source it was not given are removed. Another user's document returns 404, and every query is filtered by user.
- **A small answer key.** I wrote an 8-page fictional handbook with facts a model cannot know, plus 28 questions with expected answers and pages, and a script that scores the API (in [eval/](eval/), with instructions to rerun it). It scored 28 of 28 locally, including questions the document cannot answer. It is a small, easy document, so that shows the pipeline works, not that it is accurate on any document.
- **A privacy filter before the AI.** Names, emails, phones, links, addresses and lines like "Date of Birth" are replaced with placeholders before anything is sent to Gemini. The checks that need them (does the resume have a phone number?) run on the original text on the server only. The filter is pattern-based and not perfect, so the response includes the exact text that was sent.
- **Found limits by measuring.** Vercel's proxy rejects request bodies above about 4.5 MB with its own error, so uploads are capped at 4 MB. I found it by testing files at 4.0, 4.2, 4.4 and 4.5 MB on the live site.
- **A rate limiter that fails closed.** Redis `MULTI` with `INCR` and `EXPIRE NX` makes the window atomic. If Redis is down, requests are rejected instead of silently unlimited.
- **The real client IP behind three proxies.** Through Vercel the `X-Forwarded-For` chain has four entries; calling the API directly gives three, so no single `trust proxy` value is right for both. The Next.js proxy adds a shared-secret header, and only requests carrying it may use Vercel's client-IP header. Forged IP headers sent straight to the API are ignored.
- **Found a hosting problem by measuring.** Gemini answered "User location is not supported" for calls from Render's Singapore servers, even though the same key worked from my laptop. I proved it with a second service in Oregon, then moved the API, database and Redis there together.
- **Logs that cannot leak.** Passwords, tokens, cookies and user text are never logged. Errors go through one serializer, request logs redact secrets, and for provider failures only fixed upper-case labels from Google are logged, never its free-text message.
- **Small production image.** The API is bundled with esbuild into one file: about 115 MB of memory and a 0.4 s start, against about 230 MB with `tsx`, which matters on a 512 MB free instance.

The full plan, schema, API reference and a dated decision log are in [implementation.md](implementation.md).

## Tech stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces: `apps/api`, `apps/web`, `packages/shared` |
| Web | Next.js 16, React 19, Tailwind 4, TanStack Query |
| API | Express 5, TypeScript, Zod, pino |
| Data | PostgreSQL 17 + pgvector via Drizzle ORM (Neon in production), Redis (Upstash in production) |
| AI | Gemini through `@google/genai` (chat and `gemini-embedding-2` embeddings), behind an `LLMProvider` interface |
| Auth | bcrypt, JWT, rotating refresh tokens |
| Tests | 115 Vitest unit tests (prompt renderer, chunker, citation checks, ATS scoring, redaction, pacing); auth, rate limiting, the AI path, document Q&A and the deployed app were checked end to end against real services |
| Deploy | Docker image on Render, Next.js on Vercel |

## Run it locally

You need Node 24, pnpm and Docker.

```bash
pnpm install
docker compose up -d            # Postgres on :5433, Redis on :6379
cp .env.example .env
```

Edit `.env`:

- `DATABASE_URL=postgresql://promptly:promptly@127.0.0.1:5433/promptly`
- `JWT_ACCESS_SECRET`: any random string of 32 or more characters
- `GEMINI_API_KEY` and `LLM_MODEL`: create a key in [Google AI Studio](https://aistudio.google.com) and copy the exact model ID from there (model IDs change often)

```bash
pnpm --filter @promptly/api db:migrate
pnpm --filter @promptly/api dev          # API on http://127.0.0.1:4000

# in a second terminal
echo "API_URL=http://127.0.0.1:4000" > apps/web/.env.local
pnpm --filter @promptly/web dev          # web on http://localhost:3000
```

Run the tests with `pnpm --filter @promptly/api test`.

## What is next

Chat threads with follow-ups and streaming, custom prompt templates, a usage page, Google sign-in and an admin role. For documents: a page viewer, follow-up questions, and storing files with automatic deletion. The checklists are in [implementation.md](implementation.md#13-roadmap--checklists).

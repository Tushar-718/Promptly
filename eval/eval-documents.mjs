// Uploads a document, asks every question in a JSON file and scores the answers.
// Usage: PASSWORD=... node eval-documents.mjs --email you@example.com --file doc.pdf --questions q.json [--base URL] [--keep]
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);

const base = option("--base", "http://127.0.0.1:4000/api/v1");
const email = option("--email");
const password = process.env.PASSWORD;
const file = option("--file");
const questionsPath = option("--questions");
const keep = args.includes("--keep");

if (!email || !password || !file || !questionsPath) {
  console.error("Usage: PASSWORD=... node eval-documents.mjs --email E --file F --questions Q [--base URL] [--keep]");
  process.exit(1);
}

const questions = JSON.parse(await readFile(questionsPath, "utf8"));
if (questions.length > 20) console.warn("Warning: the AI limit is 20 questions per hour per account.");

let cookies = "";
const api = (path, options = {}) => fetch(base + path, { ...options, headers: { ...options.headers, cookie: cookies } });

// 1. Sign in. The cookies are sent by hand, because this is not a browser.
const login = await fetch(`${base}/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
if (!login.ok) throw new Error(`Login failed (HTTP ${login.status})`);
cookies = login.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");

// 2. Upload and wait until processing is finished.
const form = new FormData();
form.append("file", new Blob([await readFile(file)], { type: file.endsWith(".txt") ? "text/plain" : "application/pdf" }), basename(file));
const upload = await api("/documents", { method: "POST", body: form });
if (upload.status !== 202) throw new Error(`Upload failed (HTTP ${upload.status}): ${await upload.text()}`);
const { document } = await upload.json();
const startedAt = Date.now();

let current = document;
while (current.status === "processing") {
  if (Date.now() - startedAt > 5 * 60_000) throw new Error("Processing took more than 5 minutes");
  await new Promise((resolve) => setTimeout(resolve, 2000));
  current = (await (await api(`/documents/${document.id}`)).json()).document;
}
if (current.status !== "ready") throw new Error(`Document ${current.status}: ${current.error}`);
console.log(`Document ready after ${((Date.now() - startedAt) / 1000).toFixed(1)} s: ${current.pageCount} pages\n`);

// 3. Ask and score.
const results = [];
for (const item of questions) {
  const started = Date.now();
  const response = await api(`/documents/${document.id}/questions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: item.q }),
  });
  const ms = Date.now() - started;

  if (!response.ok) {
    results.push({ ...item, pass: false, ms, why: [`HTTP ${response.status}`], answer: (await response.text()).slice(0, 120) });
    continue;
  }

  const result = await response.json();
  const why = [];

  if (result.found !== item.found) why.push(item.found ? "said not found" : "answered, but the document has no answer");
  if (item.found && result.found) {
    for (const pattern of item.expect ?? []) {
      if (!new RegExp(pattern, "i").test(result.answer)) why.push(`missing /${pattern}/`);
    }
    if (item.page && !result.sources.some((source) => source.pageStart <= item.page && item.page <= source.pageEnd)) {
      why.push(`no source from page ${item.page}`);
    }
  }

  results.push({ ...item, pass: why.length === 0, ms, why, answer: result.answer, sourcePages: result.sources.map((s) => s.pageStart) });
}

for (const r of results) {
  console.log(`${r.pass ? "PASS" : "FAIL"}  ${String(r.ms).padStart(5)} ms  [${r.type}] ${r.q}`);
  if (!r.pass) console.log(`        ${r.why.join("; ")}\n        answer: ${r.answer}`);
}

const byType = {};
for (const r of results) {
  byType[r.type] ??= { pass: 0, total: 0 };
  byType[r.type].total++;
  if (r.pass) byType[r.type].pass++;
}
console.log("\nBy type:");
for (const [type, { pass, total }] of Object.entries(byType)) console.log(`  ${type.padEnd(16)} ${pass}/${total}`);
const passed = results.filter((r) => r.pass).length;
const average = Math.round(results.reduce((sum, r) => sum + r.ms, 0) / results.length);
console.log(`\nScore: ${passed}/${results.length} (${Math.round((passed / results.length) * 100)}%), average ${average} ms per question`);

// 4. Clean up.
if (!keep) {
  const removed = await api(`/documents/${document.id}`, { method: "DELETE" });
  console.log(removed.status === 204 ? "Document deleted." : `Could not delete the document (HTTP ${removed.status}).`);
}

import { z } from "zod";

// Zod probes `new Function` to speed up validation. Browsers enforce our
// Content-Security-Policy, which blocks that probe and reports a violation.
// So in the browser (and only there) we switch the JIT path off.
// This file must be imported BEFORE any schema is created (see index.ts).
if (typeof window !== "undefined") {
  z.config({ jitless: true });
}

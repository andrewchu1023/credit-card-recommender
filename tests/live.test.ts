// Runs the same 10 people through the real Claude. Needs ANTHROPIC_API_KEY in .env.local: npm run test:live
import { describe, expect, it } from "vitest";
import { createClaude } from "@/lib/claude";
import { recommend } from "@/lib/harness";
import { USERS } from "./users";
const key = process.env.ANTHROPIC_API_KEY;

describe.skipIf(!key)("10 pretend users (real Claude)", () => {
  for (const u of USERS) it(u.name, { timeout: 90_000 }, async () => {
    const r = await recommend(u.answers, createClaude(key!));
    console.log(`\n${u.name} (picked by ${r.pickedBy})\n` + r.picks.map((p, i) => `  ${i + 1}. ${p.name}, $${p.net}/year. ${p.reason}`).join("\n") + (r.problems.length ? `\n  problems: ${r.problems.join(" | ")}` : ""));
    const ids = r.picks.map((p) => p.id);
    expect(r.pickedBy).toBe("claude");
    expect(ids.some((i) => u.expect.includes(i)), `got ${ids}`).toBe(true);
    for (const n of u.never ?? []) expect(ids).not.toContain(n);
  });
});

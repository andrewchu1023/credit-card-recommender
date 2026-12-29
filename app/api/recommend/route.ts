import { createClaude } from "@/lib/claude";
import { recommend } from "@/lib/harness";
import { AnswersSchema } from "@/lib/types";

export const maxDuration = 60;

// Simple limit: 10 requests per person every 10 minutes. It resets when the server restarts,
// so also set a spending limit in the Claude Console.
const LIMIT = 10, WINDOW = 10 * 60_000;
const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (tooMany(ip)) return Response.json({ error: "You've made a lot of searches. Try again in 10 minutes." }, { status: 429 });

  const text = await req.text();
  if (text.length > 5000) return Response.json({ error: "That's too much text. Shorten your notes and try again." }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(text); } catch { body = null; }
  const parsed = AnswersSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Some answers are missing or not valid. Go back and check them." }, { status: 400 });

  const key = process.env.ANTHROPIC_API_KEY;
  const { problems, ...result } = await recommend(parsed.data, key ? createClaude(key) : null);
  // Only the harness's own notes are logged. Scores, income and typed notes never are.
  if (result.pickedBy === "math" && key) console.warn(`Claude was not used: ${problems.length} problem(s)`);
  return Response.json(result);
}

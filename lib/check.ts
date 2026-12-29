// The checking half of the harness: Claude's answer is not shown until it passes this.
import type { ClaudePicks } from "./claude";

const PROMISES = /approv|guarante|pre-?qualif|(will|sure to) get (this|the) card|be accepted/i;

/** Every number inside a value, including numbers written inside text. */
export function numbersIn(value: unknown): Set<number> {
  const found = new Set<number>();
  for (const m of JSON.stringify(value).matchAll(/\d[\d,]*(?:\.\d+)?/g)) found.add(Number(m[0].replace(/,/g, "")));
  return found;
}

export function checkPicks(answer: ClaudePicks, shortlist: { id: string }[], shopper: object, want: number): string[] {
  const problems: string[] = [];
  const byId = new Map(shortlist.map((c) => [c.id, c]));
  const shopperNumbers = numbersIn(shopper);
  if (answer.picks.length !== want) problems.push(`Choose exactly ${want} cards. You chose ${answer.picks.length}.`);
  if (new Set(answer.picks.map((p) => p.id)).size !== answer.picks.length) problems.push("Every card must be different.");

  for (const p of answer.picks) {
    const facts = byId.get(p.id);
    if (!facts) { problems.push(`"${p.id}" is not on the shortlist.`); continue; }
    if (!p.reason.trim() || p.reason.length > 220) problems.push(`${p.id}: the reason must be one short sentence.`);
    if (PROMISES.test(p.reason)) problems.push(`${p.id}: don't talk about approval or make promises.`);
    const allowed = numbersIn(facts);
    for (const n of numbersIn(p.reason)) if (!allowed.has(n) && !shopperNumbers.has(n)) problems.push(`${p.id}: the number ${n} is not in the facts. Remove it.`);
  }
  return problems;
}

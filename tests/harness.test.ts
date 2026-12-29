import { benefitsFor } from "@/lib/benefits";
import { describe, expect, it, vi } from "vitest";
import { CARDS } from "@/lib/cards";
import { checkPicks } from "@/lib/check";
import type { Brain, ClaudePicks } from "@/lib/claude";
import { recommend } from "@/lib/harness";
import { splitPages } from "@/lib/pages";
import { biltRentPoints, buildProfile, evaluate, fitsCredit, isStarter, rank } from "@/lib/score";
import type { Answers, Card, Extras } from "@/lib/types";
import { USERS } from "./users";

const card = (id: string) => CARDS.find((c) => c.id === id) as Card;
const A = (over: Partial<Answers> = {}): Answers => ({ credit: "740", income: "50", fee: "any", spend: { dining: 400 }, goals: [], airline: null, notes: [], ...over });
const profit = (id: string, over: Partial<Answers>, x?: Extras) => evaluate(card(id), buildProfile(A(over), x));
const noExtras: Extras = { spend: [], airline: null, brands: [], goals: [], maxFee: null, unsupported: null };
/** A pretend Claude. Each entry in "answers" is what it says on that attempt. */
const fake = (answers: ((ids: string[]) => ClaudePicks | Error)[], extras: Extras = noExtras) => {
  let n = 0;
  const brain: Brain = {
    readNotes: vi.fn(async () => extras),
    pick: vi.fn(async (facts: object) => {
      const r = answers[Math.min(n++, answers.length - 1)]((facts as { shortlist: { id: string }[] }).shortlist.map((c) => c.id));
      if (r instanceof Error) throw r;
      return r;
    }),
  };
  return brain;
};
const good = (ids: string[]): ClaudePicks => ({ picks: ids.slice(0, 3).map((id) => ({ id, reason: "It fits how you spend." })) });

describe("10 pretend users (math only)", () => {
  for (const u of USERS) it(u.name, async () => {
    const r = await recommend(u.answers, null);
    const ids = r.picks.map((p) => p.id);
    expect(ids).toHaveLength(3);
    expect(ids.some((i) => u.expect.includes(i)), `got ${ids}`).toBe(true);
    if (u.first) expect(u.first).toContain(ids[0]);
    for (const n of u.never ?? []) expect(ids).not.toContain(n);
    if (u.says) expect(r.messages.join(" ")).toMatch(u.says);
    const p = buildProfile(u.answers);
    for (const pick of r.picks) { expect(fitsCredit(card(pick.id), p.score, p.student)).toBe(true); expect(pick.annualFee).toBeLessThanOrEqual(p.maxFee); }
  });
});

describe("math", () => {
  it("simple: $400 dining at 3% is $144 a year", () => expect(profit("capital-one-savor", {}).net).toBeCloseTo(144));
  it("adds half of hard-to-use credits and subtracts the fee", () => expect(profit("amex-gold", {}).net).toBeCloseTo(4800 * 0.04 + 212 - 325));
  it("limit: 6% stops after $6,000 of groceries", () => expect(profit("amex-blue-cash-preferred", { spend: { groceries: 900 } }).rewards).toBeCloseTo(6000 * 0.06 + 4800 * 0.01));
  it("shared limit: groceries and gas split Southwest Plus's $5,000", () => expect(profit("southwest-plus", { spend: { groceries: 400, gas: 200 } }).rewards).toBeCloseTo((5000 * 2 + 2200) / 100));
  it("pick-one card: only the best category gets the bonus", () => {
    const m = profit("bilt-obsidian", { spend: { dining: 500, groceries: 200 } });
    expect(m.chosenCategory).toBe("dining");
    expect(m.earnings.map((e) => e.rate)).toEqual([3, 1]);
  });
  it("Bilt rent tiers", () => expect([200, 500, 1000, 1500, 2000].map((s) => biltRentPoints(2000, s))).toEqual([250, 1000, 1500, 2000, 2500]));
  it("rent on a normal card earns nothing", () => expect(profit("citi-double-cash", { spend: { rent: 2000 } }).rewards).toBe(0));
  it("airline rate only counts for that airline", () => {
    expect(profit("united-explorer", { spend: { flights: 100 }, airline: "United" }).earnings[0].rate).toBe(3);
    expect(profit("united-explorer", { spend: { flights: 100 }, airline: "Delta" }).earnings[0].rate).toBe(1);
  });
  it("bonus counts only if they'd spend enough to get it", () => {
    expect(profit("chase-sapphire-preferred", { spend: { dining: 400 } }).bonus).toBe(0);
    expect(profit("chase-sapphire-preferred", { spend: { dining: 2000 } }).bonus).toBe(750);
    expect(profit("chase-sapphire-preferred", { spend: { dining: 2000 }, goals: ["travelPoints"] }).bonus).toBe(1125);
  });
  it("order = yearly value + a third of the bonus, or all of it for bonus hunters", () => {
    const m = profit("chase-sapphire-preferred", { spend: { dining: 2000 } });
    expect(m.score).toBeCloseTo(m.net + 250);
    const b = profit("chase-sapphire-preferred", { spend: { dining: 2000 }, goals: ["bigBonus"] });
    expect(b.score).toBeCloseTo(b.net + 750);
  });
  it("free bags depend on how much they fly", () => {
    const bag = (flights: number, airline: "United" | "Delta") => profit("united-explorer", { spend: { flights }, airline }).perks.find((x) => x.name === "free checked bags")?.value ?? 0;
    expect(bag(445 / 12, "United")).toBeCloseTo(1.55 * 0.5 * 45);
    expect(bag(400, "Delta")).toBe(0);
  });
  it("a credit never counts for more than they spend on it", () => {
    const v = (flights: number) => profit("capital-one-venture-x", { spend: { flights } }).perks[0].value;
    expect(v(10)).toBe(120); expect(v(500)).toBe(300);
    expect(profit("capital-one-venture-x", { spend: { dining: 400 } }).perks.map((x) => x.name)).toEqual(["10,000 points each year"]);
  });
  it("no card ever gives a broken number", () => { for (const c of CARDS) expect(Number.isFinite(evaluate(c, buildProfile(A({ spend: { dining: 1, rent: 1000, gas: 900, flights: 20000 } }))).net)).toBe(true); });
});

describe("filters", () => {
  const ids = (over: Partial<Answers>, x?: Extras) => rank(buildProfile(A(over), x)).map((m) => m.card.id);
  it("hides student cards from non-students", () => { expect(ids({})).not.toContain("capital-one-savor-student"); expect(ids({ income: "student", credit: "none" })).toContain("capital-one-savor-student"); });
  it("hides membership cards until the store is mentioned", () => { expect(ids({})).not.toContain("costco-anywhere-visa"); expect(ids({}, { ...noExtras, brands: ["costco"] })).toContain("costco-anywhere-visa"); });
  it("first year free", () => { for (const i of ids({ fee: "firstYearFree" })) expect(card(i).firstYearFee).toBe(0); });
  it("hides airline and hotel cards nobody asked for", () => { for (const i of ids({})) { expect(card(i).airline).toBeNull(); expect(i).not.toMatch(/hilton|hyatt|marriott|ihg/); } expect(ids({ airline: "Delta" })).toContain("delta-skymiles-gold"); });
  it("no foreign fees", () => { for (const i of ids({ goals: ["noForeignFee"] })) expect(card(i).foreignTransactionFee).toBe("none"); });
});

it("someone who rents and flies one airline sees a card for each", async () => {
  const r = await recommend(A({ credit: "700", fee: "150", airline: "United", spend: { rent: 2500, flights: 200, dining: 500, gas: 300 } }), null);
  const cards = r.picks.map((p) => card(p.id));
  expect(cards.some((c) => c.rates.rent)).toBe(true);
  expect(cards.some((c) => c.airline === "United")).toBe(true);
});

describe("rethink with question 6", () => {
  it("adds rideshare, redoes the math and changes the top card", async () => {
    const before = await recommend(A({ fee: "0", spend: { groceries: 100 } }), null);
    const after = await recommend(A({ fee: "0", spend: { groceries: 100 }, notes: ["I spend about $600 a month on rideshare"] }), null);
    expect(after.understood[0]).toBe("Rideshare: $600 a month added");
    expect(after.picks[0].id).not.toBe(before.picks[0].id);
    expect(after.picks[0].earnings.find((e) => e.category === "rideshare")!.rate).toBeGreaterThanOrEqual(3);
  });
  it("says so when no amount was given", async () => expect((await recommend(A({ notes: ["I use the subway a lot"] }), null)).understood[0]).toMatch(/didn't give an amount.*\$100/));
  it("uses what Claude read", async () => {
    const r = await recommend(A({ notes: ["x"] }), fake([good], { ...noExtras, spend: [{ category: "dining", monthly: 600, mode: "set" }], maxFee: 0 }));
    expect(r.picks[0].earnings[0].monthly).toBe(600);
    for (const p of r.picks) expect(p.annualFee).toBe(0);
  });
});

describe("checking Claude's answer", () => {
  it("accepts a good answer", async () => { const b = fake([good]); const r = await recommend(A(), b); expect(r.pickedBy).toBe("claude"); expect(b.pick).toHaveBeenCalledTimes(1); });
  it("asks again after a made-up card, then accepts the fix", async () => {
    const b = fake([(ids) => ({ picks: [{ id: "super-platinum-9000", reason: "Best." }, ...good(ids).picks.slice(1)] }), good]);
    const r = await recommend(A(), b);
    expect(r.pickedBy).toBe("claude");
    expect((b.pick as ReturnType<typeof vi.fn>).mock.calls[1][1][0]).toMatch(/not on the shortlist/);
  });
  const bad: [string, (ids: string[]) => ClaudePicks | Error][] = [
    ["a wrong number", (ids) => ({ picks: good(ids).picks.map((p) => ({ ...p, reason: "You'd earn $9,999 a year." })) })],
    ["an approval promise", (ids) => ({ picks: good(ids).picks.map((p) => ({ ...p, reason: "You'll be approved for sure." })) })],
    ["the same card three times", (ids) => ({ picks: [0, 1, 2].map(() => ({ id: ids[0], reason: "Good." })) })],
    ["only two cards", (ids) => ({ picks: good(ids).picks.slice(0, 2) })],
    ["Claude being down", () => new Error("overloaded")],
  ];
  for (const [name, answer] of bad) it(`falls back to the math after ${name}, twice`, async () => {
    const b = fake([answer]);
    const r = await recommend(A(), b);
    expect(r.pickedBy).toBe("math"); expect(b.pick).toHaveBeenCalledTimes(2);
    expect(r.picks).toHaveLength(3); expect(r.picks[0].reason).toMatch(/You'd earn the most/);
  });
  it("allows numbers from the facts", () => expect(checkPicks({ picks: [{ id: "a", reason: "Earn 3% on dining, about $1,144 a year, with a $95 fee." }] }, [{ id: "a", earns: "3%", net: "$1,144", fee: "$95" } as { id: string }], {}, 1)).toEqual([]));
  it("never sends the score or income to Claude", async () => {
    const b = fake([good]); await recommend(A({ credit: "740", income: "150" }), b);
    const sent = JSON.stringify((b.pick as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(sent).not.toMatch(/income|salary|credit_?score|740/i);
  });
});

it('"up to" bonuses count for half', () => expect(profit("amex-platinum", { spend: { dining: 3000 }, goals: ["travelPoints"] }).bonus).toBe(1269));

it("Freedom Rise is for no history, not a low score", async () => {
  const ids = async (credit: "none" | "300" | "580") => (await recommend({ credit, income: "skip", spend: { groceries: 200 }, fee: "0", goals: [], airline: null, notes: [] }, null)).picks.map((p) => p.id);
  expect(await ids("none")).toContain("chase-freedom-rise");
  for (const c of ["300", "580"] as const) { const got = await ids(c); expect(got).not.toContain("chase-freedom-rise"); expect(got.length).toBe(3); }
});

const ask = { income: "50", spend: { groceries: 300, dining: 200 }, fee: "any", goals: [], airline: null, notes: [] } as const;
it('"Build my credit" keeps starter cards when the score is under 670', async () => {
  const r = await recommend({ ...ask, spend: { ...ask.spend }, notes: [], credit: "630", goals: ["buildCredit"] }, null);
  expect(r.picks.length).toBe(3);
  for (const p of r.picks) expect(isStarter(card(p.id))).toBe(true);
});
it("income adds a warning about big fees, and never removes a card", async () => {
  const run = (income: "15" | "150") => recommend({ ...ask, spend: { flights: 900, dining: 500 }, goals: ["travelPoints"], notes: [], credit: "740", income }, null);
  const low = await run("15"), high = await run("150");
  expect(low.picks.map((p) => p.id)).toEqual(high.picks.map((p) => p.id));
  expect(low.picks.some((p) => p.incomeWarning)).toBe(true);
  expect(high.picks.every((p) => !p.incomeWarning || p.annualFee >= 1500)).toBe(true);
});

it("every card gets 1 to 5 benefits, with no blanks", () => {
  for (const c of CARDS) { const b = benefitsFor(c); expect(b.length).toBeGreaterThan(0); expect(b.length).toBeLessThanOrEqual(5); expect(b.join(" ")).not.toMatch(/undefined|null|NaN/); }
});
it("the lines on the page add up to the total", async () => {
  for (const u of USERS) for (const p of (await recommend(u.answers, null)).picks) expect(p.rewards + p.perks.reduce((s, x) => s + x.value, 0) - p.annualFee).toBe(p.net);
});
it("Bilt Obsidian shows dining or groceries as one choice", () => expect(benefitsFor(card("bilt-obsidian"))[0]).toBe("3x points on dining or groceries (you pick one), up to a spending limit"));

it("up to 10 cards share a page, and more than 10 show 5 at a time", () => {
  const sizes = (n: number) => splitPages(Array.from({ length: n }, (_, i) => i)).map((p) => p.length);
  expect(sizes(9)).toEqual([9]);
  expect(sizes(10)).toEqual([10]);
  expect(sizes(11)).toEqual([5, 5, 1]);
  expect(sizes(44)).toEqual([5, 5, 5, 5, 5, 5, 5, 5, 4]);
});
it("lists every card that fits exactly once, after the top 3", async () => {
  for (const brain of [null, fake([(ids) => good([...ids].reverse())])]) {
    const r = await recommend(A(), brain);
    const ids = [...r.picks, ...r.others].map((p) => p.id);
    expect(r.picks).toHaveLength(3); expect(ids).toHaveLength(r.matched); expect(new Set(ids).size).toBe(r.matched);
  }
});
it("mentions the usual score only to people who didn't pick 700 or higher", async () => {
  const notes = async (credit: Answers["credit"]) => { const r = await recommend(A({ credit }), null); return [...r.picks, ...r.others].filter((p) => p.scoreNote).length; };
  for (const c of ["700", "740", "800"] as const) expect(await notes(c)).toBe(0);
  for (const c of ["670", "630", "unsure"] as const) expect(await notes(c)).toBeGreaterThan(0);
});
it("every premium card lists its perks", () => {
  for (const c of CARDS) { if (c.annualFee >= 95) expect(c.memberPerks.length, c.id).toBeGreaterThan(0); expect(new Set(c.memberPerks.map((p) => p.name)).size).toBe(c.memberPerks.length); }
  expect(card("chase-sapphire-reserve").memberPerks).toContainEqual(expect.objectContaining({ name: "DoorDash DashPass", worth: "$120" }));
});

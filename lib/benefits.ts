// Turns a card's data into at most 5 short benefits for the results page. No AI here, so nothing can be made up.
import { CATEGORIES, CATEGORY_NAMES, type Card, type Category } from "./types";

// Extra rates for booking through the bank's travel site. They come from each card's notes and aren't in the math.
const TRAVEL_SITE: Record<string, string> = {
  "citi-double-cash": "5% on hotels and rental cars booked through Citi Travel",
  "capital-one-quicksilver": "5% on hotels and rental cars booked through Capital One Travel",
  "capital-one-venture": "5x miles on hotels and rental cars booked through Capital One Travel",
  "capital-one-venture-x": "10x miles on hotels and rental cars booked through Capital One Travel",
  "capital-one-ventureone": "5x miles on hotels and rental cars booked through Capital One Travel",
  "citi-strata": "5x points on hotels and rental cars booked through Citi Travel",
  "citi-strata-premier": "10x points on hotels and rental cars booked through Citi Travel",
  "citi-strata-elite": "12x points on hotels and rental cars booked through Citi Travel",
};

// Conditions that belong right next to a card's best rate. They come from each card's notes.
const CONDITION: Record<string, string> = {
  "paypal-cashback-mastercard": " when you pay with PayPal",
  "tilt-essentials": " with AutoPay on",
  "usbank-cash-plus": " (you pick two)",
  "usbank-smartly": " with a U.S. Bank account",
  "fidelity-rewards-visa": " with a Fidelity account",
};

const list = (names: string[], word = "and") => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${word} ${names.at(-1)}`);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function benefitsFor(card: Card): string[] {
  const cash = card.rewardUnit.startsWith("cash");
  const rate = (n: number) => (cash ? `${n}% cash back` : `${n}x ${card.rewardUnit}`);
  const base = card.rates.other ?? 0;
  const pick = card.chooseOneCategory ?? [];
  const limited = (cats: Category[]) => (card.spendingCaps.some((s) => s.categories.some((c) => cats.includes(c))) ? ", up to a spending limit" : "");

  // Group kinds of spending that earn the same rate, best rate first.
  const lines: { rate: number; text: string }[] = [];
  const own = card.rates.flightsOwnAirline ?? 0;
  if (card.airline && own > (card.rates.flights ?? 0)) lines.push({ rate: own, text: `${rate(own)} on ${card.airline} flights` });
  for (const [store, r] of Object.entries(card.storeRates)) if (r > base) lines.push({ rate: r, text: `${rate(r)} at ${store === "ihg" ? "IHG" : store === "doordash" ? "DoorDash" : cap(store)}` });
  const groups = new Map<string, { rate: number; cats: Category[]; pick: boolean }>();
  for (const c of CATEGORIES) {
    const r = card.rates[c] ?? 0;
    if (c === "rent" || c === "other" || r <= base) continue;
    const key = `${r}${pick.includes(c)}${pick.includes(c) ? "" : limited([c])}`; // a limit on groceries shouldn't look like a limit on streaming
    const g = groups.get(key) ?? { rate: r, cats: [], pick: pick.includes(c) };
    g.cats.push(c);
    groups.set(key, g);
  }
  for (const g of groups.values()) {
    const names = g.cats.map((c) => CATEGORY_NAMES[c]);
    const shown = names.length > 5 ? [...names.slice(0, 3), "more"] : names;
    lines.push({ rate: g.rate, text: `${rate(g.rate)} on ${g.pick ? `${list(shown, names.length > 5 ? "and" : "or")} (you pick one)` : list(shown)}${limited(g.cats)}` });
  }
  if (/rotating/.test(card.caps ?? "")) lines.push({ rate: 5, text: "5% cash back in categories that change every 3 months, up to a spending limit" });
  lines.sort((a, b) => b.rate - a.rate);

  const out = lines.slice(0, 3).map((l) => l.text);
  if (!lines.length && base) out.push(`${rate(base)} on everything`);
  if (out[0] && CONDITION[card.id]) out[0] = out[0].replace(/(, up to a spending limit)?$/, `${CONDITION[card.id]}$1`);
  if (card.rates.rent) out.push(`Up to ${card.rates.rent}x points on rent, with no added fee`);
  if (TRAVEL_SITE[card.id]) out.push(TRAVEL_SITE[card.id]);
  if (card.freeCheckedBag) out.push(`Free first checked bag on ${card.airline}`);
  const credits = card.yearlyPerks.filter((p) => p.kind === "credit").sort((a, b) => b.yearly - a.yearly);
  if (credits.length === 1) out.push(`Up to $${credits[0].yearly} a year in ${credits[0].name}`);
  if (credits.length > 1) out.push(`Yearly credits, such as up to $${credits[0].yearly} in ${credits[0].name}`);
  if (card.yearlyPerks.some((p) => p.kind === "freeNight")) out.push("A free hotel night each year");
  if (card.anniversaryPoints) out.push(`${card.anniversaryPoints.toLocaleString("en-US")} bonus ${card.rewardUnit} each year`);
  if (card.id === "capital-one-platinum") out.push("Helps you build credit, with no deposit");
  if (card.foreignTransactionFee === "none") out.push("No foreign fees");
  if (card.annualFee === 0) out.push("No yearly fee");
  if (lines.length && base) out.push(`${rate(base)} on everything else${card.id === "apple-card" ? " with Apple Pay" : ""}`);
  return out.slice(0, 5);
}

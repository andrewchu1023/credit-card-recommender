// The math half of the harness. No AI in this file: LLMs can get numbers wrong, code doesn't.
import { AVERAGE_MONTHLY, AVERAGE_TICKET, BAG_FEE, BAG_FEES_PER_TICKET, BAGS_PER_PASSENGER, BONUS_YEARS, HARD_CREDIT_USE, PLACEHOLDER_MONTHLY, VARIABLE_BONUS_SHARE } from "./assumptions";
import { CARDS } from "./cards";
import { CATEGORY_NAMES, type Answers, type Card, type Category, type Earning, type Extras, type Goal, type Match, type Perk } from "./types";

export interface Profile {
  score: number; scoreKnown: boolean; noHistory: boolean; student: boolean; income: number | null;
  spend: Partial<Record<Category, number>>; maxFee: number; firstYearFree: boolean;
  goals: Set<Goal>; airline: string | null; brands: Set<string>;
}

const SCORES: Record<Answers["credit"], number> = { none: 300, "300": 300, "580": 580, "630": 630, "670": 670, "700": 700, "740": 740, "800": 800, unsure: 670 };
const FEES: Record<Answers["fee"], number> = { "0": 0, "50": 50, "100": 100, "150": 150, "400": 400, any: Infinity, firstYearFree: Infinity };
/** Used only when someone names a category but gives no amount. We always tell them we did this. */
export const guessMonthly = (c: Category) => AVERAGE_MONTHLY[c] ?? PLACEHOLDER_MONTHLY;

/** Combine the button answers with anything we learned from typed notes. */
export function buildProfile(a: Answers, extras?: Extras): Profile {
  const spend: Profile["spend"] = { ...a.spend };
  for (const s of extras?.spend ?? []) {
    const now = spend[s.category] ?? 0;
    if (s.monthly === null) spend[s.category] = now || guessMonthly(s.category);
    else spend[s.category] = s.mode === "set" ? s.monthly : now + s.monthly;
  }
  const airline = extras?.airline ?? a.airline;
  return {
    score: SCORES[a.credit], scoreKnown: a.credit !== "unsure", noHistory: a.credit === "none", student: a.income === "student",
    income: ["student", "skip"].includes(a.income) ? null : Number(a.income) * 1000,
    spend, maxFee: extras?.maxFee ?? FEES[a.fee], firstYearFree: a.fee === "firstYearFree" && extras?.maxFee == null,
    goals: new Set([...a.goals, ...(extras?.goals ?? [])]), airline, brands: new Set(extras?.brands ?? []),
  };
}

/** Which cards may fit this person's credit, before looking at spending. */
export function fitsCredit(card: Card, score: number, student: boolean, noHistory = false): boolean {
  // Made for people with no history yet, not for repairing a low score (NerdWallet: not for 629 or lower).
  if (card.id === "chase-freedom-rise") return noHistory || score >= 630;
  if (card.requiresTag === "student") return student;
  return score >= card.creditScoreMin && score <= card.creditScoreMax;
}

/** Made for people who are building or rebuilding credit. */
export const isStarter = (c: Card) => c.creditScoreMax < 740 || c.id === "chase-freedom-rise";

/** Banks rarely publish income minimums, so income never removes a card. It only adds a warning when the fee is
 *  $95 or more and at least 1% of the lowest income in their range. The 1% is our own rule of thumb. */
export function incomeWarning(card: Card, p: Profile): string | null {
  if (card.annualFee < 95 || (p.income === null && !p.student)) return null;
  if (card.annualFee < (p.income ?? 0) * 0.01) return null;
  return `The $${card.annualFee} yearly fee is a lot for the income you picked. The bank will ask about your income too.`;
}

const HOTELS = ["hilton", "hyatt", "marriott", "ihg"];

/** One rate on everything: no categories, limits or choices to keep track of. */
export function isSimple(c: Card): boolean {
  const r = c.rates;
  return !c.chooseOneCategory && !c.spendingCaps.length && !/rotating/.test(c.caps ?? "") && [r.dining, r.groceries, r.gas, r.flights, r.hotels].every((x) => x === r.other);
}

function isAllowed(card: Card, p: Profile): boolean {
  if (!fitsCredit(card, p.score, p.student, p.noHistory)) return false;
  if (card.requiresTag && card.requiresTag !== "student" && !p.brands.has(card.requiresTag)) return false; // needs a store membership they didn't mention
  if (p.firstYearFree) { if (card.firstYearFee > 0) return false; }
  else if (card.annualFee > p.maxFee) return false;
  if (p.goals.has("noForeignFee") && card.foreignTransactionFee !== "none") return false;
  if (card.airline && card.airline !== p.airline) return false; // airline miles and perks only help people who fly that airline
  const hotel = HOTELS.find((h) => card.storeRates[h]);
  if (hotel && !p.brands.has(hotel)) return false;
  const isRentCard = card.rates.rent && (p.spend.rent ?? 0) > 0; // rent cards only pay points, so keep them for renters
  const cash = card.rewardUnit.startsWith("cash");
  const wantsCash = p.goals.has("cashBack"), wantsPoints = p.goals.has("travelPoints") || p.airline !== null;
  if (wantsCash && !wantsPoints && !cash && !isRentCard) return false;
  return true;
}

const BRAND_CATEGORY: Record<string, Category> = {
  amazon: "onlineShopping", apple: "onlineShopping", walmart: "groceries", instacart: "groceries", doordash: "dining",
  costco: "warehouseClubs", hilton: "hotels", hyatt: "hotels", marriott: "hotels", ihg: "hotels",
};

function rateFor(card: Card, cat: Category, p: Profile): { rate: number; label?: string } {
  let rate = card.rates[cat] ?? 0;
  let label: string | undefined;
  if (cat === "flights" && p.airline && card.airline === p.airline && (card.rates.flightsOwnAirline ?? 0) > rate) {
    rate = card.rates.flightsOwnAirline!; label = `${p.airline} flights`;
  }
  for (const [store, r] of Object.entries(card.storeRates))
    if (p.brands.has(store) && BRAND_CATEGORY[store] === cat && r > rate) { rate = r; label = `${CATEGORY_NAMES[cat]} at ${store[0].toUpperCase()}${store.slice(1)}`; }
  return { rate, label };
}

/** Bilt's rent rate depends on how much else you put on the card, compared with your rent. */
export function biltRentPoints(rent: number, everyday: number): number {
  const share = rent ? everyday / rent : 0;
  if (share < 0.25) return 250;
  return rent * (share >= 1 ? 1.25 : share >= 0.75 ? 1 : share >= 0.5 ? 0.75 : 0.5);
}

/** Dollars a year from perks this person would likely use. A credit never counts for more than they spend on what it covers. */
export function perksFor(card: Card, p: Profile, pv: number): Perk[] {
  const left = Object.fromEntries(Object.entries(p.spend).map(([c, m]) => [c, m * 12])) as Record<string, number>;
  const out: Perk[] = [];
  for (const k of card.yearlyPerks) {
    if (k.onlyWith && k.onlyWith !== p.airline && !p.brands.has(k.onlyWith)) continue;
    let value = Math.min(k.easy ? k.yearly : k.yearly * HARD_CREDIT_USE, k.uses.reduce((s, c) => s + (left[c] ?? 0), 0));
    if (value <= 0) continue;
    out.push({ name: k.name, value });
    for (const c of k.uses) { const used = Math.min(left[c] ?? 0, value); left[c] = (left[c] ?? 0) - used; value -= used; }
  }
  if (card.anniversaryPoints) out.push({ name: `${card.anniversaryPoints.toLocaleString("en-US")} points each year`, value: (card.anniversaryPoints * pv) / 100 });
  if (card.freeCheckedBag && card.airline === p.airline) {
    const tickets = ((p.spend.flights ?? 0) * 12) / AVERAGE_TICKET;
    const value = tickets * BAG_FEES_PER_TICKET * BAGS_PER_PASSENGER * BAG_FEE;
    if (value > 0) out.push({ name: "free checked bags", value });
  }
  return out;
}

export function evaluate(card: Card, p: Profile): Match {
  // Points are worth more to people who'll use them for travel. Everyone else gets the easy, lower value.
  const forTravel = p.goals.has("travelPoints") || (p.airline !== null && card.airline === p.airline);
  const pv = forTravel ? card.pointValueCentsLow : card.pointValueCentsSimple;
  const list = (Object.entries(p.spend) as [Category, number][]).filter(([, m]) => m > 0);
  const everyday = list.filter(([c]) => c !== "rent").reduce((s, [, m]) => s + m, 0);
  const base = card.rates.other ?? 0;

  const run = (chosen: Category | null) => {
    const left = card.spendingCaps.map((c) => c.yearlyLimit);
    const earnings: Earning[] = list.map(([category, monthly]) => {
      const year = monthly * 12;
      if (category === "rent") {
        // Other cards can pay rent only through services that usually charge about 3%, so we count $0.
        const points = card.rates.rent ? biltRentPoints(monthly, everyday) * 12 : 0;
        return { category, monthly, rate: year ? points / year : 0, yearly: (points * pv) / 100 };
      }
      const found = rateFor(card, category, p);
      let rate = found.rate;
      const label = found.label;
      if (card.chooseOneCategory?.includes(category) && category !== chosen) rate = base;
      const ci = card.spendingCaps.findIndex((c) => c.categories.includes(category));
      let amount = year * rate;
      if (ci >= 0 && rate > card.spendingCaps[ci].rateAfterLimit) {
        const atBonus = Math.min(year, left[ci]);
        left[ci] -= atBonus;
        amount = atBonus * rate + (year - atBonus) * card.spendingCaps[ci].rateAfterLimit;
      }
      return { category, monthly, rate: year ? amount / year : rate, yearly: (amount * pv) / 100, label };
    });
    return { chosen, earnings, rewards: earnings.reduce((s, e) => s + e.yearly, 0) };
  };

  const options: (Category | null)[] = card.chooseOneCategory ?? [null];
  const best = options.map(run).sort((a, b) => b.rewards - a.rewards)[0];
  const perks = perksFor(card, p, pv);
  const net = best.rewards + perks.reduce((sum, x) => sum + x.value, 0) - card.annualFee;
  const b = card.welcomeBonus;
  const bonusWorth = b ? b.estimatedValue * (/varies/.test(card.welcomeOffer) ? VARIABLE_BONUS_SHARE : 1) * (card.rewardUnit.startsWith("cash") ? 1 : pv / card.pointValueCentsLow) : 0;
  const bonus = b && everyday * (b.months ?? 3) >= b.spendRequired ? Math.round(bonusWorth) : 0;
  // The order is real dollars too: a normal year, plus one-time extras (bonus and any free first year) spread over 3 years.
  // Someone who asked for a big bonus is ranked by their first year instead.
  const oneTime = bonus + card.annualFee - card.firstYearFee;
  const average = net + oneTime / BONUS_YEARS;
  const score = p.goals.has("bigBonus") ? net + oneTime : average;
  return { card, earnings: best.earnings, rewards: best.rewards, perks, net, bonus, pointValue: pv, chosenCategory: card.chooseOneCategory ? best.chosen : null, average, score };
}

export function rank(p: Profile): Match[] {
  let cards = CARDS.filter((c) => isAllowed(c, p));
  // These two are preferences, so they apply only when enough cards are left to choose from. Rent cards always stay for renters.
  const prefer = (test: (c: Card) => unknown) => {
    const kept = cards.filter((c) => test(c) || (c.rates.rent && (p.spend.rent ?? 0) > 0));
    if (kept.length >= 3) cards = kept;
  };
  if (p.goals.has("travelPoints") && !p.goals.has("cashBack")) prefer((c) => /points|miles|Avios/.test(c.rewardUnit));
  if (p.goals.has("simple")) prefer(isSimple);
  // Below 670, "build my credit" keeps the starter cards. Above that they don't need one, and the harness says so.
  if (p.goals.has("buildCredit") && p.score < 670) prefer(isStarter);
  const matches = cards.map((c) => evaluate(c, p)).sort((a, b) => b.score - a.score || a.card.annualFee - b.card.annualFee);
  // If someone pays rent or names an airline, the best card for that always makes the top 3,
  // even when a general card earns a bit more. They asked for it, so they should get to see it.
  const promote = (wanted: (c: Card) => unknown, place = 2) => {
    const i = matches.findIndex((m) => wanted(m.card));
    if (i > place) matches.splice(place, 0, ...matches.splice(i, 1));
  };
  if ((p.spend.rent ?? 0) > 0) promote((c) => c.rates.rent);
  if (p.airline) promote((c) => c.airline === p.airline, matches[2]?.card.rates.rent ? 1 : 2);
  return matches;
}

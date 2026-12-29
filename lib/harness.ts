// The harness. It runs in this order:
//   1. read typed notes (Claude)   2. filter + math + match (code)
//   3. pick 3 and explain (Claude) 4. check the picks (code), ask once more if wrong, then fall back to the math
//   5. list every other card that fits, in order of value (code)
import { CARDS } from "./cards";
import { benefitsFor } from "./benefits";
import { checkPicks } from "./check";
import type { Brain } from "./claude";
import { readNotesSimply } from "./keywords";
import { buildProfile, guessMonthly, incomeWarning, rank, type Profile } from "./score";
import { CATEGORY_NAMES, ExtrasSchema, type Answers, type Category, type Extras, type Match, type Pick, type Result } from "./types";

const SHORTLIST = 8;
const PICKS = 3;
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const unit = (m: Match) => (m.card.rewardUnit.startsWith("cash") ? "%" : "x");
const show = (rate: number) => String(Math.round(rate * 100) / 100);

export async function recommend(answers: Answers, brain: Brain | null): Promise<Result> {
  const messages: string[] = [];
  const problems: string[] = [];

  // 1. Typed notes become data
  let extras: Extras | undefined;
  if (answers.notes.length) {
    try {
      if (!brain) throw new Error("no key");
      extras = ExtrasSchema.parse(await brain.readNotes(answers.notes, answers.spend));
    } catch {
      extras = readNotesSimply(answers.notes);
      if (brain) problems.push("Claude could not read the notes, so the backup reader was used.");
    }
  }

  // 2. Filters, math and matches
  const profile = buildProfile(answers, extras);
  const matches = rank(profile);
  messages.push(...explainLimits(profile, matches));
  if (extras?.unsupported) messages.push(extras.unsupported);
  const shortlist = matches.slice(0, SHORTLIST);
  const want = Math.min(PICKS, shortlist.length);

  // 3 and 4. Claude picks, code checks
  let chosen: { match: Match; reason: string }[] | null = null;
  if (brain && want > 0) {
    const cards = shortlist.map(factsFor);
    // Credit score and income are deliberately left out: Claude doesn't need them.
    const shopper = {
      monthly_spending: Object.fromEntries(Object.entries(profile.spend).filter(([, v]) => v).map(([k, v]) => [CATEGORY_NAMES[k as Category], `$${v}`])),
      wants: [...profile.goals], airline: profile.airline, notes: answers.notes,
    };
    let feedback: string[] = [];
    for (let attempt = 1; attempt <= 2 && !chosen; attempt++) {
      try {
        const answer = await brain.pick({ choose: want, shopper, shortlist: cards }, feedback);
        feedback = checkPicks(answer, cards, shopper, want);
        if (feedback.length === 0) chosen = answer.picks.map((p) => ({ match: shortlist.find((m) => m.card.id === p.id)!, reason: p.reason.trim() }));
        else problems.push(...feedback.map((f) => `Attempt ${attempt}: ${f}`));
      } catch (e) {
        problems.push(`Attempt ${attempt}: ${e instanceof Error ? e.message : "Claude failed"}`);
      }
    }
  }
  const pickedBy = chosen ? "claude" : "math";
  chosen ??= shortlist.slice(0, want).map((match) => ({ match, reason: plainReason(match) }));

  const top = new Set(chosen.map((c) => c.match.card.id));

  return {
    picks: chosen.map(({ match, reason }) => toPick(match, reason, profile)),
    others: matches.filter((m) => !top.has(m.card.id)).map((m) => toPick(m, plainReason(m), profile)),
    matched: matches.length, total: CARDS.length,
    understood: extras ? describe(extras) : [], messages, pickedBy, problems,
  };
}

/** The total people see, built from the same rounded numbers as the lines above it, so it always adds up. */
const shownNet = (m: Match) => Math.round(m.rewards) + m.perks.reduce((s, x) => s + Math.round(x.value), 0) - m.card.annualFee;

/** The only facts Claude sees about a card. The check compares its reason with these. */
function factsFor(m: Match) {
  const c = m.card;
  return {
    id: c.id, name: c.name,
    average_per_year_over_3_years: money(m.average), yearly_net: money(shownNet(m)), yearly_rewards: money(m.rewards),
    yearly_perks: m.perks.map((x) => ({ name: x.name, likely_value: money(x.value) })), yearly_fee: money(c.annualFee), first_year_fee: money(c.firstYearFee),
    reward_type: c.rewardUnit.replace(" %", ""),
    earns: m.earnings.map((e) => ({ on: e.label ?? CATEGORY_NAMES[e.category], rate: `${show(e.rate)}${unit(m)}`, per_year: money(e.yearly) })),
    picked_bonus_category: m.chosenCategory ? CATEGORY_NAMES[m.chosenCategory] : null,
    welcome_offer: c.welcomeOffer, foreign_fee: c.foreignTransactionFee, needs: c.requires, limits: c.caps,
    type: c.categories, notes: c.notes,
  };
}

function plainReason(m: Match): string {
  const top = [...m.earnings].sort((a, b) => b.yearly - a.yearly)[0];
  if (!top || top.yearly < 1) return "It can help you build credit.";
  return `You'd earn the most on ${top.label ?? CATEGORY_NAMES[top.category]}.`;
}

function explainLimits(p: Profile, matches: Match[]): string[] {
  const out: string[] = [];
  if (!p.scoreKnown) out.push("You weren't sure of your score, so we assumed about 670. Check it before you apply.");
  if ((p.spend.rent ?? 0) > 0 && !matches.some((m) => m.card.rates.rent)) {
    const rentMin = Math.min(...CARDS.filter((c) => c.rates.rent).map((c) => c.creditScoreMin));
    out.push(p.score < rentMin
      ? `Cards that reward rent usually look for a score of about ${rentMin} or higher. These picks can help with your other spending while you build your score.`
      : "No rent rewards card fits your other choices, so rent isn't counted in these picks.");
  }
  if (matches.length === 0) out.push("No card fits every choice. Try a higher yearly fee, or remove one of the things that matter to you.");
  else if (matches.length < PICKS) out.push(`Only ${matches.length} ${matches.length === 1 ? "card fits" : "cards fit"} all your choices.`);
  if (p.goals.has("buildCredit") && p.scoreKnown && p.score >= 670) out.push("Your score already fits most rewards cards, so you don't need a credit-building card. Paying on time with any of these keeps building it.");
  if (!Object.values(p.spend).some((v) => v)) out.push("Add what you spend each month to see how much you'd earn.");
  return out;
}

function describe(x: Extras): string[] {
  const out = x.spend.map((s) => s.monthly === null
    ? `${cap(CATEGORY_NAMES[s.category])}: you didn't give an amount, so we used your earlier answer or ${money(guessMonthly(s.category))} a month`
    : `${cap(CATEGORY_NAMES[s.category])}: ${money(s.monthly)} a month${s.mode === "add" ? " added" : ""}`);
  if (x.airline) out.push(`Airline: ${x.airline}`);
  if (x.brands.length) out.push(`Brands: ${x.brands.map(cap).join(", ")}`);
  if (x.maxFee !== null) out.push(`Highest yearly fee: ${money(x.maxFee)}`);
  return out;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Someone who picked 700 or higher doesn't need to hear about a card's usual score. */
function scoreNote(c: Match["card"], p: Profile): string | null {
  if (p.score >= 700 || c.creditScoreMin <= 300) return null;
  return `Usually needs a score of about ${c.creditScoreMin} or higher${c.creditScoreBasis.startsWith("LOW") ? " (a general estimate)" : ""}`;
}

/** Facts shown to the person always come from the dataset, never from Claude. */
function toPick(m: Match, reason: string, p: Profile): Pick {
  const c = m.card;
  // Rent goes on the card only if the card can pay it.
  const yearlySpend = m.earnings.reduce((s, e) => s + (e.category === "rent" && !c.rates.rent ? 0 : e.monthly * 12), 0);
  const points = c.rewardUnit.startsWith("cash") || c.rewardUnit === "none" ? null : Math.round((m.rewards * 100) / m.pointValue);
  return {
    benefits: benefitsFor(c), yearlySpend, pointsEarned: points,
    feeCoveredAt: c.annualFee && m.rewards ? Math.ceil((c.annualFee / m.rewards) * yearlySpend / 100) * 100 : null,
    id: c.id, name: c.name, issuer: c.issuer, reason, incomeWarning: incomeWarning(c, p), annualFee: c.annualFee, firstYearFee: c.firstYearFee, rewardUnit: c.rewardUnit,
    earnings: m.earnings, rewards: Math.round(m.rewards), perks: m.perks.map((x) => ({ ...x, value: Math.round(x.value) })), net: shownNet(m), threeYearAverage: Math.round(m.average), pointValueCents: m.pointValue,
    chosenCategory: m.chosenCategory ? CATEGORY_NAMES[m.chosenCategory] : null, caps: c.caps, requires: c.requires,
    welcomeOffer: c.welcomeOffer, bonusValue: m.bonus, bonusOutOfReach: m.bonus === 0 && (c.welcomeBonus?.spendRequired ?? 0) > 0, memberPerks: c.memberPerks, apr: c.aprPercent, foreignFee: c.foreignTransactionFee ?? "not found",
    scoreNote: scoreNote(c, p), notes: c.notes, url: c.officialUrl, lastChecked: c.lastChecked,
  };
}

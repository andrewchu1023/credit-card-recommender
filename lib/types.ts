import { z } from "zod";

// Everything a person can spend on. These names match the "rates" in data/cards.json.
export const CATEGORIES = [
  "dining", "groceries", "rent", "flights", "hotels", "gas", "onlineShopping",
  "streaming", "rideshare", "transit", "warehouseClubs", "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_NAMES: Record<Category, string> = {
  dining: "dining", groceries: "groceries", rent: "rent or mortgage", flights: "flights", hotels: "hotels",
  gas: "gas", onlineShopping: "online shopping", streaming: "streaming", rideshare: "rideshare",
  transit: "transit", warehouseClubs: "warehouse clubs", other: "everything else",
};

export const AIRLINES = ["American", "Delta", "United", "Southwest", "JetBlue", "Alaska / Hawaiian", "Air Canada", "British Airways / Aer Lingus / Iberia"] as const;
export const BRANDS = ["amazon", "walmart", "costco", "sams", "verizon", "apple", "instacart", "doordash", "hilton", "hyatt", "marriott", "ihg"] as const;
export const GOALS = ["cashBack", "travelPoints", "bigBonus", "buildCredit", "noForeignFee", "simple"] as const;
export type Goal = (typeof GOALS)[number];

const money = z.number().min(0).max(100000);

// The answers the browser sends. Anything that doesn't fit this shape is rejected.
export const AnswersSchema = z.object({
  credit: z.enum(["none", "300", "580", "630", "670", "700", "740", "800", "unsure"]),
  income: z.enum(["student", "0", "15", "30", "50", "75", "100", "150", "skip"]),
  spend: z.partialRecord(z.enum(CATEGORIES), money),
  fee: z.enum(["0", "50", "100", "150", "400", "any", "firstYearFree"]),
  goals: z.array(z.enum(GOALS)).max(6),
  airline: z.enum(AIRLINES).nullable(),
  notes: z.array(z.string().trim().min(1).max(300)).max(5),
});
export type Answers = z.infer<typeof AnswersSchema>;

// What the LLM is allowed to pull out of the text a person types.
export const ExtrasSchema = z.object({
  spend: z.array(z.object({ category: z.enum(CATEGORIES), monthly: money.nullable(), mode: z.enum(["set", "add"]) })).max(12),
  airline: z.enum(AIRLINES).nullable(),
  brands: z.array(z.enum(BRANDS)).max(6),
  goals: z.array(z.enum(GOALS)).max(6),
  maxFee: z.number().min(0).max(2000).nullable(),
  unsupported: z.string().max(200).nullable(),
});
export type Extras = z.infer<typeof ExtrasSchema>;

export interface Card {
  id: string; name: string; issuer: string; categories: string[];
  annualFee: number; firstYearFee: number; rewardUnit: string; rewardProgram: string;
  rates: Record<Category, number | null> & { flightsOwnAirline: number | null; flightsViaIssuerPortal: number | null };
  airline: string | null; chooseOneCategory: Category[] | null;
  spendingCaps: { categories: Category[]; yearlyLimit: number; rateAfterLimit: number }[];
  storeRates: Record<string, number>; requires: string | null; requiresTag: string | null;
  caps: string | null; welcomeOffer: string; welcomeBonus: { estimatedValue: number; spendRequired: number; months: number | null } | null;
  aprPercent: string; foreignTransactionFee: string | null;
  creditScoreMin: number; creditScoreMax: number; creditScoreBasis: string;
  notes: string | null; officialUrl: string; lastChecked: string;
  pointValueCentsLow: number; pointValueCentsSimple: number;
  yearlyPerks: { name: string; yearly: number; uses: Category[]; easy: boolean; kind: string; onlyWith: string | null }[];
  anniversaryPoints: number; freeCheckedBag: boolean; memberPerks: MemberPerk[];
}

/** A membership, credit or status that comes with a premium card. Shown to people, but not part of the math. */
export interface MemberPerk { name: string; worth: string | null; note: string }

export interface Perk { name: string; value: number }

export interface Earning { category: Category; monthly: number; rate: number; yearly: number; label?: string }

export interface Match {
  card: Card; earnings: Earning[]; rewards: number; perks: Perk[]; net: number; bonus: number; pointValue: number; chosenCategory: Category | null; average: number; score: number;
}

export interface Pick {
  id: string; name: string; issuer: string; reason: string; benefits: string[]; yearlySpend: number; pointsEarned: number | null; feeCoveredAt: number | null; incomeWarning: string | null;
  annualFee: number; firstYearFee: number; rewardUnit: string;
  earnings: Earning[]; rewards: number; perks: Perk[]; net: number; threeYearAverage: number; pointValueCents: number;
  chosenCategory: string | null; caps: string | null; requires: string | null;
  welcomeOffer: string; bonusValue: number; bonusOutOfReach: boolean; memberPerks: MemberPerk[]; apr: string; foreignFee: string;
  scoreNote: string | null; notes: string | null; url: string; lastChecked: string;
}

export interface Result {
  /** The top 3, then every other card that fits, in order of value. */
  picks: Pick[]; others: Pick[]; matched: number; total: number;
  understood: string[]; messages: string[]; pickedBy: "claude" | "math"; problems: string[];
}

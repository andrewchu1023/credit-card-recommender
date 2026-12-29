// 10 made-up people. "expect" lists cards where at least one should be in the final 3.
import type { Answers } from "@/lib/types";
const base: Omit<Answers, "credit" | "spend"> = { income: "50", fee: "0", goals: [], airline: null, notes: [] };
export interface TestUser { name: string; answers: Answers; expect: string[]; first?: string[]; never?: string[]; says?: RegExp }

export const USERS: TestUser[] = [
  { name: "Maya, 720, wants a rent card", answers: { ...base, credit: "700", spend: { rent: 2000, dining: 250, groceries: 300, other: 500 }, notes: ["I want a card for rent."] }, expect: ["bilt-blue"], first: ["bilt-blue"] },
  { name: "Andre, 760, rent and eats out a lot", answers: { ...base, credit: "740", income: "75", fee: "100", spend: { rent: 1800, dining: 900, groceries: 300, other: 400 } }, expect: ["bilt-obsidian"] },
  { name: "Sofia, 700, dining cash back", answers: { ...base, credit: "700", goals: ["cashBack"], spend: { dining: 600, groceries: 200, other: 300 } }, expect: ["capital-one-savor"] },
  { name: "Ken, 750, big grocery bill", answers: { ...base, credit: "740", income: "100", fee: "100", goals: ["cashBack"], spend: { groceries: 900, dining: 150, other: 400 } }, expect: ["amex-blue-cash-preferred", "capital-one-savor"] },
  { name: "Priya, 780, flies often on any airline", answers: { ...base, credit: "740", income: "150", fee: "any", goals: ["travelPoints"], spend: { flights: 900, dining: 500, hotels: 400, other: 600 } }, expect: ["chase-sapphire-reserve", "wells-fargo-autograph-journey", "citi-strata-premier"], never: ["united-explorer", "delta-skymiles-gold"] },
  { name: "Luis, 710, always flies United", answers: { ...base, credit: "700", income: "50", fee: "150", airline: "United", spend: { flights: 400, dining: 200, other: 300 } }, expect: ["united-explorer", "united-gateway"] },
  { name: "Tasha, 650, fair credit and food", answers: { ...base, credit: "630", income: "30", fee: "50", goals: ["cashBack"], spend: { dining: 300, groceries: 300, other: 200 } }, expect: ["capital-one-savorone", "tilt-essentials", "mission-lane-gold-line"], never: ["capital-one-savor"] },
  { name: "Ben, 560, rebuilding credit", answers: { ...base, credit: "300", income: "30", goals: ["buildCredit"], spend: { groceries: 200, gas: 100, other: 200 } }, expect: ["capital-one-quicksilver-secured"], never: ["citi-double-cash", "chase-freedom-rise"] },
  { name: "Chloe, 740, one simple card", answers: { ...base, credit: "740", income: "75", goals: ["simple", "cashBack"], spend: { other: 1500 } }, expect: ["citi-double-cash", "wells-fargo-active-cash", "fidelity-rewards-visa"], first: ["citi-double-cash", "wells-fargo-active-cash", "fidelity-rewards-visa", "usbank-smartly", "apple-card"] },
  { name: "Omar, 600, wants a rent card", answers: { ...base, credit: "580", income: "30", spend: { rent: 1500, groceries: 250, dining: 150 }, notes: ["I want a rent card."] }, expect: ["capital-one-quicksilver-secured"], never: ["chase-freedom-rise", "bilt-blue", "bilt-obsidian", "bilt-palladium"], says: /score of about 670/ },
];

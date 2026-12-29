// Backup reader for typed notes, used only when Claude can't be reached. It's simple on purpose.
import { AIRLINES, BRANDS, type Category, type Extras } from "./types";

const WORDS: [RegExp, Category][] = [
  [/rideshare|ride share|\buber\b(?! eats)|\blyft\b|\btaxi/i, "rideshare"],
  [/transit|subway|\bbus(es)?\b|\btrains?\b|parking|\btolls?\b|commut/i, "transit"],
  [/streaming|netflix|spotify|hulu/i, "streaming"],
  [/\bcostco\b|sam'?s club|warehouse/i, "warehouseClubs"],
  [/\brent\b|mortgage/i, "rent"],
  [/\bgas\b|gasoline|fuel/i, "gas"],
  [/hotels?\b/i, "hotels"],
  [/flights?\b|airfare|plane tickets?/i, "flights"],
  [/grocer(y|ies)|supermarket/i, "groceries"],
  [/dining|restaurants?|takeout|eat(ing)? out|uber eats/i, "dining"],
  [/online shopping|shop(ping)? online|amazon/i, "onlineShopping"],
  [/vet\b|medical|doctor|tuition|insurance|utilities|phone bill|\bgym\b/i, "other"],
];

export function readNotesSimply(notes: string[]): Extras {
  const spend: Extras["spend"] = [];
  const text = notes.join(". ");
  for (const part of text.split(/[.;,!\n]|\band\b(?=[^.]*\$)/i)) {
    const hit = WORDS.find(([re]) => re.test(part));
    if (!hit || spend.some((s) => s.category === hit[1])) continue;
    const m = part.match(/\$?\s?(\d[\d,]*(?:\.\d+)?)/);
    let monthly = m ? Number(m[1].replace(/,/g, "")) : null;
    if (monthly !== null && /year|annual/i.test(part)) monthly = Math.round(monthly / 12);
    else if (monthly !== null && /week/i.test(part)) monthly = Math.round(monthly * 4.33);
    if (monthly !== null && monthly > 100000) monthly = null;
    spend.push({ category: hit[1], monthly, mode: /actually|instead|not \$/i.test(part) ? "set" : "add" });
  }
  const airline = AIRLINES.find((a) => a.split(" / ").some((n) => new RegExp(`\\b${n}\\b(?! express)`, "i").test(text))) ?? null;
  return { spend, airline, brands: BRANDS.filter((b) => new RegExp(`\\b${b === "sams" ? "sam'?s club" : b}\\b`, "i").test(text)), goals: [], maxFee: null, unsupported: null };
}

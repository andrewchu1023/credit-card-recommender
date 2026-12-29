import type { Answers, Category, Goal } from "@/lib/types";

export const CREDIT: [Answers["credit"], string][] = [
  ["none", "No credit history"], ["300", "Below 580"], ["580", "580–629"], ["630", "630–669"], ["670", "670–699"],
  ["700", "700–739"], ["740", "740–799"], ["800", "800+"], ["unsure", "Not sure"],
];
export const INCOME: [Answers["income"], string][] = [
  ["student", "Student"], ["0", "Under $15k"], ["15", "$15k–$30k"], ["30", "$30k–$50k"], ["50", "$50k–$75k"],
  ["75", "$75k–$100k"], ["100", "$100k–$150k"], ["150", "Over $150k"], ["skip", "Skip"],
];
// Tap-to-fill monthly estimates. The second list is for people who picked "Over $150k".
export const SPEND: [Category, string, number[], number[]][] = [
  ["dining", "Dining and takeout", [150, 350, 700, 1200], [500, 1000, 2000, 4000]],
  ["groceries", "Groceries", [250, 500, 900, 1400], [500, 1000, 1800, 3000]],
  ["rent", "Rent or mortgage", [1000, 1500, 2500, 4000], [2500, 4000, 6000, 10000]],
  ["flights", "Flights", [50, 150, 400, 800], [300, 800, 2000, 5000]],
  ["hotels", "Hotels", [50, 150, 400, 800], [300, 1000, 2500, 6000]],
  ["gas", "Gas", [75, 200, 350, 600], [150, 300, 500, 900]],
  ["onlineShopping", "Online shopping", [100, 250, 500, 1000], [500, 1000, 2500, 5000]],
  ["other", "A bit of everything", [500, 1000, 2000, 4000], [3000, 6000, 10000, 20000]],
];
export const MAX_MONTHLY = 100000;
export const FEE: [Answers["fee"], string][] = [
  ["0", "No, $0 only"], ["50", "Up to $50"], ["100", "Up to $100"], ["150", "Up to $150"], ["400", "Up to $400"],
  ["any", "Any amount if it's worth it"], ["firstYearFree", "Only if the first year is free"],
];
export type GoalChoice = Goal | "airline";
export const GOAL: [GoalChoice, string][] = [
  ["cashBack", "Cash back"], ["travelPoints", "Travel points"], ["bigBonus", "Big welcome bonus"], ["buildCredit", "Build my credit"],
  ["noForeignFee", "No foreign fees"], ["airline", "I fly one airline a lot"], ["simple", "Simple, one card for everything"],
];

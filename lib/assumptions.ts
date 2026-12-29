// Every number the ranking uses that isn't a card fact. Each one has a source,
// unless its note says it's a judgment call.
// Change a value here and the whole app updates. Checked December 28, 2026.

/** A welcome bonus is paid once, so a third of it counts per year. NerdWallet also values cards over three years.
 *  https://www.nerdwallet.com/business/credit-cards/methodology */
export const BONUS_YEARS = 3;

/** Some offers say "up to" and you only learn your amount after applying, so half counts.
 *  This one is a judgment call, not a researched figure. */
export const VARIABLE_BONUS_SHARE = 0.5;

/** First checked bag, one way, on American, Delta, United, Southwest and Alaska.
 *  https://www.goodflightdeals.com/research/checked-bag-fee-index-2026 */
export const BAG_FEE = 45;

/** Average US domestic ticket, Q2 2026. 55% are round trips and 45% one way, so a ticket covers 1.55 bag fees.
 *  https://www.bts.gov/newsroom/second-quarter-2026-average-air-fare-decreased-002-first-quarter-2026 */
export const AVERAGE_TICKET = 445;
export const BAG_FEES_PER_TICKET = 1.55;

/** Bags checked per passenger. 471 million domestic bags in 2025 for roughly 840 million domestic passengers is about 0.56.
 *  Rounded down because some people check two. https://dailypassport.com/u-s-airlines-most-lost-delayed-bags/ */
export const BAGS_PER_PASSENGER = 0.5;

/** Share of a hard-to-use credit people really use. Kudos found 43% of eligible Platinum users never used one monthly credit.
 *  https://site.joinkudos.com/blog/the-200-billion-credit-card-secret-how-americans-leave-billions-on-the-table */
export const HARD_CREDIT_USE = 0.5; // 57% used that one; rounded down to be careful

/** Used only when someone names a category but no amount. Average US household, 2025, per month.
 *  https://www.bls.gov/news.release/cesan.nr0.htm (rent uses average shelter cost) */
export const AVERAGE_MONTHLY: Record<string, number> = { rent: 1470, groceries: 540, dining: 345, gas: 210 };
/** No average found for the other categories, so this is a placeholder. The person is always told. */
export const PLACEHOLDER_MONTHLY = 100;

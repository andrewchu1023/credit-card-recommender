// How the results are split into pages: up to 10 cards share one page, and more than 10 show 5 at a time.
export const ONE_PAGE_MAX = 10;
export const PER_PAGE = 5;

export function splitPages<T>(cards: T[]): T[][] {
  if (cards.length <= ONE_PAGE_MAX) return [cards];
  return Array.from({ length: Math.ceil(cards.length / PER_PAGE) }, (_, i) => cards.slice(i * PER_PAGE, (i + 1) * PER_PAGE));
}

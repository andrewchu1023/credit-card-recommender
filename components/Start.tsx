import { CARDS } from "@/lib/cards";
import type { Card } from "@/lib/types";
import { Logo } from "./Logo";
import { Plastic } from "./Plastic";

// Some of the companies whose cards we compare. The test finds that company's cards in our list.
const by = (issuer: string) => (c: Card) => c.issuer === issuer;
const named = (word: string) => (c: Card) => c.name.includes(word);
const BRANDS: [string, string, (c: Card) => boolean][] = [
  ["Chase", "chase.com", by("Chase")],
  ["American Express", "americanexpress.com", by("American Express")],
  ["Capital One", "capitalone.com", by("Capital One")],
  ["Citi", "citi.com", by("Citi")],
  ["Bank of America", "bankofamerica.com", by("Bank of America")],
  ["Wells Fargo", "wellsfargo.com", by("Wells Fargo")],
  ["U.S. Bank", "usbank.com", by("U.S. Bank")],
  ["Bilt", "bilt.com", named("Bilt")],
  ["Delta", "delta.com", named("Delta")],
  ["United", "united.com", named("United")],
  ["Hilton", "hilton.com", named("Hilton")],
  ["Marriott", "marriott.com", named("Marriott")],
];

export function Start({ onStart }: { onStart: () => void }) {
  return (
    <main className="start">
      <div className="pitch">
        <h1>Find the credit card that fits you</h1>
        <p className="lead">Answer 6 quick questions and see which of {CARDS.length} real US cards are worth the most to you.</p>
        <button className="primary" onClick={onStart}>Find my card</button>
        <p className="small">Free, with no sign-up.</p>
      </div>
      <div className="fan" aria-hidden="true">
        <Plastic tone="gold" petals={6} wave={0.16} top="" number="">{null}</Plastic>
        <Plastic tone="navy" petals={9} wave={0.2} top="" number="">{null}</Plastic>
        <Plastic tone="green" petals={5} wave={0.12} top="Card Picker" number={<><b>{CARDS.length}</b> cards compared</>}>
          <p className="holder">Rewards, fees, bonuses and perks</p>
        </Plastic>
      </div>
      <section className="brands">
        <h2>Compare cards from</h2>
        <ul>
          {BRANDS.map(([name, site, test]) => {
            const count = CARDS.filter(test).length;
            return <li key={site}><Logo site={site} size={44} /><span><strong>{name}</strong>{count} {count === 1 ? "card" : "cards"}</span></li>;
          })}
        </ul>
        <p className="small">Logos belong to their companies. We aren't connected to any of them.</p>
      </section>
    </main>
  );
}

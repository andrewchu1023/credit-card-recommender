import { useEffect, useRef, useState, type RefObject } from "react";
import { LAST_CHECKED } from "@/lib/cards";
import { splitPages } from "@/lib/pages";
import { CATEGORY_NAMES, type Pick, type Result } from "@/lib/types";
import { Logo, siteOf } from "./Logo";
import { Plastic, type Tone } from "./Plastic";

const TONES: Tone[] = ["green", "navy", "gold"];
const money = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const checked = new Date(`${LAST_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Results({ result, heading, error, notesLeft, onAdd, onEdit, onRestart }: {
  result: Result; heading: RefObject<HTMLHeadingElement | null>; error: string | null; notesLeft: number;
  onAdd: (text: string) => void; onEdit: () => void; onRestart: () => void;
}) {
  const [text, setText] = useState("");
  const [page, setPage] = useState(0);
  const list = useRef<HTMLElement>(null);
  const moved = useRef(false);
  const cards = [...result.picks, ...result.others];
  const n = cards.length;
  const pages = splitPages(cards);
  const before = pages.slice(0, page).reduce((sum, p) => sum + p.length, 0);
  const go = (to: number) => { moved.current = true; setPage(to); };
  // After a page change, start at the top of the new cards.
  useEffect(() => {
    if (!moved.current) return;
    list.current?.focus({ preventScroll: true });
    list.current?.scrollIntoView();
  }, [page]);
  return (
    <main className="results">
      <header>
        <h1 ref={heading} tabIndex={-1}>{n === 0 ? "No card fits every answer" : n === 1 ? "The one card that fits you" : "Your best cards"}</h1>
        <p className="lead">{result.matched} of {result.total} cards fit your answers{n > 1 ? ", best first. The order also counts sign-up bonuses" : ""}.</p>
        {result.understood.length > 0 && <p className="heard"><strong>Added from your note:</strong> {result.understood.join("; ")}.</p>}
        {result.messages.map((m) => <p key={m} className="message">{m}</p>)}
      </header>

      <section ref={list} tabIndex={-1} className="list" aria-label={pages.length > 1 ? `Cards, page ${page + 1} of ${pages.length}` : "Cards"}>
        {pages.length > 1 && <p className="showing">Cards {before + 1}–{before + pages[page].length} of {n}</p>}
        <ol className="picks" start={before + 1}>{pages[page].map((p, i) => <PickRow key={p.id} pick={p} tone={TONES[(before + i) % 3]} place={before + i + 1} />)}</ol>
        {pages.length > 1 && <Pager page={page} sizes={pages.map((p) => p.length)} onGo={go} />}
      </section>

      <section className="more">
        <h2>Did we miss anything?</h2>
        {notesLeft > 0 ? (
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onAdd(text.trim()); }}>
            <p>Tell us, and we'll redo the math and pick again.</p>
            <textarea aria-label="Did we miss anything?" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="I spend about $150 a month on rideshare and transit" />
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={!text.trim()}>Pick again</button>
          </form>
        ) : <p>You've added 5 notes, which is the most we can use. Change your answers to try something new.</p>}
        <div className="again"><button className="quiet" onClick={onEdit}>Change my answers</button><button className="quiet" onClick={onRestart}>Start over</button></div>
      </section>

      <footer>
        <p>These are estimates, not financial advice. The bank decides who gets approved. Card details were last checked {checked} and can change, so read the bank's page before you apply.</p>
        <p>Card designs here are ours, not the banks' real cards. Logos belong to their companies. We aren't connected to any bank. Some card data comes from <a href="https://github.com/cwasley/earnrate">EarnRate</a> by Collin Wasley (<a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>), with changes.</p>
      </footer>
    </main>
  );
}

function Pager({ page, sizes, onGo }: { page: number; sizes: number[]; onGo: (page: number) => void }) {
  const next = sizes[page + 1];
  return (
    <nav className="pager" aria-label="Pages of cards">
      <button className="quiet" disabled={page === 0} onClick={() => onGo(page - 1)}>Back</button>
      <div className="page-numbers">
        {sizes.map((_, i) => <button key={i} aria-label={`Page ${i + 1}`} aria-current={i === page ? "page" : undefined} onClick={() => onGo(i)}>{i + 1}</button>)}
      </div>
      <button className="primary" disabled={!next} onClick={() => onGo(page + 1)}>{!next ? "Last page" : next === 1 ? "Next card" : `Next ${next} cards`}</button>
      <p className="small">Page {page + 1} of {sizes.length}</p>
    </nav>
  );
}

/** The one-time offer for new cardholders, then what comes with a premium card. */
function SignUp({ pick: p }: { pick: Pick }) {
  const offer = p.welcomeOffer !== "None";
  if (!offer && !p.memberPerks.length) return null;
  return (
    <section className="signup">
      {offer && <>
        <h3>Sign-up bonus</h3>
        <p className="offer">{p.welcomeOffer}</p>
        {p.bonusValue > 0 && <p className="small">Worth about {money(p.bonusValue)}, one time. It isn't in the yearly value.</p>}
        {p.bonusOutOfReach && <p className="small">At the spending you entered, you might not reach this one.</p>}
      </>}
      {p.memberPerks.length > 0 && <>
        <h3>Perks you get with this card</h3>
        <ul className="perks">
          {p.memberPerks.map((x) => <li key={x.name}><strong>{x.name}</strong>{x.worth && <b className="worth">{x.worth}</b>}<span>{x.note}</span></li>)}
        </ul>
        <p className="small">Amounts are the most you can get. The yearly value only counts perks that match your spending.</p>
      </>}
    </section>
  );
}

function PickRow({ pick: p, tone, place }: { pick: Pick; tone: Tone; place: number }) {
  const cash = p.rewardUnit.startsWith("cash");
  const seed = [...p.id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const unit = cash ? "cash back" : p.rewardUnit;
  const perks = p.perks.reduce((sum, x) => sum + x.value, 0);
  const skipsRent = p.earnings.some((e) => e.category === "rent" && e.monthly > 0 && e.yearly === 0);
  const watch = [p.incomeWarning,
    p.requires && `You need: ${p.requires}`, p.caps && `Limits: ${p.caps}`, p.notes,
    p.foreignFee !== "none" && p.foreignFee !== "not found" && `Foreign transaction fee: ${p.foreignFee}`,
    p.scoreNote,
    p.apr && `Interest rate if you don't pay in full: ${p.apr}${/\d$/.test(p.apr) ? "%" : ""}`].filter(Boolean) as string[];
  return (
    <li className="pick">
      <div className="pick-card" aria-hidden="true">
        <Plastic tone={tone} petals={5 + (seed % 9)} wave={0.14 + (seed % 5) * 0.04} top={p.name.startsWith("Bilt") ? "Bilt" : p.issuer} number={<>{p.net > 0 && "up to "}<b>{money(p.net)}</b> value per year</>}>
          <p className="holder">{p.name}</p>
        </Plastic>
      </div>
      <div className="pick-text">
        <div className="pick-name"><Logo site={siteOf(p.url)} /><h2>{place}. {p.name}</h2></div>
        <p className="reason">{p.reason}</p>
        <div className="benefits"><h3>Benefits</h3><ul>{p.benefits.map((b) => <li key={b}>{b}</li>)}</ul></div>
        <SignUp pick={p} />
        <table>
          <caption>What you'd get</caption>
          <tbody>
            <tr><th scope="row">You spend in a year{skipsRent && <span> (not counting rent)</span>}</th><td>{money(p.yearlySpend)}</td></tr>
            {p.pointsEarned !== null && <tr><th scope="row">{cap(unit)} you earn</th><td>about {p.pointsEarned.toLocaleString("en-US", { maximumSignificantDigits: 3 })}</td></tr>}
            <tr className="earned"><th scope="row">{p.pointsEarned !== null ? `Those ${unit} in dollars` : p.rewardUnit === "none" ? "Rewards you earn" : "Cash back you earn"}</th><td>{money(p.rewards)}</td></tr>
            {perks > 0 && <tr><th scope="row">{p.perks.length === 1 ? cap(p.perks[0].name) : "Perks"} you'd likely use</th><td>+{money(perks)}</td></tr>}
            <tr><th scope="row">Yearly fee{p.firstYearFee < p.annualFee && <span> ({p.firstYearFee ? money(p.firstYearFee) : "free"} the first year)</span>}</th><td>{p.annualFee ? money(-p.annualFee) : "$0"}</td></tr>
          </tbody>
          <tfoot><tr><th scope="row">Total value each year</th><td>{money(p.net)}</td></tr></tfoot>
        </table>
        {p.feeCoveredAt !== null && <p className="small">{p.feeCoveredAt <= p.yearlySpend ? `The yearly fee pays for itself after you spend about ${money(p.feeCoveredAt)}.` : "At this spending, your rewards alone don't cover the yearly fee."}</p>}
        <div className="folds">
          <details>
            <summary>See the full math</summary>
            <table>
              <tbody>
                {p.earnings.map((e) => (
                  <tr key={e.category}><th scope="row">{cap(e.label ?? CATEGORY_NAMES[e.category])}<span> {money(e.monthly)} a month{e.rate > 0 ? ` at ${cash ? `${Math.round(e.rate * 10) / 10}%` : `${Math.round(e.rate * 100) / 100}x`}` : ""}</span></th><td>{money(e.yearly)}</td></tr>
                ))}
                {p.perks.map((x) => <tr key={x.name}><th scope="row">{cap(x.name)}</th><td>{money(x.value)}</td></tr>)}
              </tbody>
            </table>
            {p.pointsEarned !== null && <p className="small">We count each of your {unit} as about {p.pointValueCents} {p.pointValueCents === 1 ? "cent" : "cents"}.</p>}
            {skipsRent && <p className="small">This card doesn't reward rent, so rent is left out.</p>}
          </details>
          <details><summary>Things to know first</summary><ul>{watch.map((w) => <li key={w}>{w}</li>)}</ul></details>
        </div>
        <a className="visit" href={p.url} target="_blank" rel="noopener noreferrer">See this card on the bank's site</a>
      </div>
    </li>
  );
}

import { useState, type RefObject } from "react";
import { LAST_CHECKED } from "@/lib/cards";
import { CATEGORY_NAMES, type Pick, type Result } from "@/lib/types";
import { Plastic, type Tone } from "./Plastic";

const TONES: Tone[] = ["green", "rose", "gold"];
const money = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const checked = new Date(`${LAST_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Results({ result, heading, error, notesLeft, onAdd, onEdit, onRestart }: {
  result: Result; heading: RefObject<HTMLHeadingElement | null>; error: string | null; notesLeft: number;
  onAdd: (text: string) => void; onEdit: () => void; onRestart: () => void;
}) {
  const [text, setText] = useState("");
  const n = result.picks.length;
  return (
    <main className="results">
      <header>
        <h1 ref={heading} tabIndex={-1}>{n === 0 ? "No card fits every answer" : n === 1 ? "The one card that fits you" : `Your top ${n} cards`}</h1>
        <p className="lead">{result.matched} of {result.total} cards fit your answers.</p>
        {result.understood.length > 0 && <p className="heard"><strong>Added from your note:</strong> {result.understood.join("; ")}.</p>}
        {result.messages.map((m) => <p key={m} className="message">{m}</p>)}
      </header>

      <ol className="picks">{result.picks.map((p, i) => <PickRow key={p.id} pick={p} tone={TONES[i % 3]} place={i + 1} />)}</ol>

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

/** The bank's own website icon, loaded through Google's icon service. If it can't load, nothing shows. */
function Logo({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const site = new URL(url).hostname.split(".").slice(-2).join(".");
  return <img className="logo" src={`https://www.google.com/s2/favicons?domain=${site}&sz=128`} alt="" width={40} height={40} referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

function PickRow({ pick: p, tone, place }: { pick: Pick; tone: Tone; place: number }) {
  const cash = p.rewardUnit.startsWith("cash");
  const seed = [...p.id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const unit = cash ? "cash back" : p.rewardUnit;
  const perks = p.perks.reduce((sum, x) => sum + x.value, 0);
  const skipsRent = p.earnings.some((e) => e.category === "rent" && e.monthly > 0 && e.yearly === 0);
  const watch = [p.incomeWarning,
    p.welcomeOffer !== "None" && `New card offer: ${p.welcomeOffer}.${p.bonusValue > 0 ? ` We count it as about ${money(p.bonusValue)}, one time. It isn't in the total above.` : ""}`,
    p.requires && `You need: ${p.requires}`, p.caps && `Limits: ${p.caps}`, p.notes,
    p.foreignFee !== "none" && p.foreignFee !== "not found" && `Foreign transaction fee: ${p.foreignFee}`,
    p.creditScoreMin > 300 && `Usually needs a score of about ${p.creditScoreMin} or higher${p.creditIsGuess ? " (a general estimate)" : ""}`,
    p.apr && `Interest rate if you don't pay in full: ${p.apr}${/\d$/.test(p.apr) ? "%" : ""}`].filter(Boolean) as string[];
  return (
    <li className="pick">
      <div className="pick-card" aria-hidden="true">
        <Plastic tone={tone} petals={5 + (seed % 9)} wave={0.14 + (seed % 5) * 0.04} top={p.name.startsWith("Bilt") ? "Bilt" : p.issuer} number={<><b>{money(p.net)}</b> a year</>}>
          <p className="holder">{p.name}</p>
        </Plastic>
      </div>
      <div className="pick-text">
        <div className="pick-name"><Logo url={p.url} /><h2>{place}. {p.name}</h2></div>
        <p className="reason">{p.reason}</p>
        <div className="benefits"><h3>Benefits</h3><ul>{p.benefits.map((b) => <li key={b}>{b}</li>)}</ul></div>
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

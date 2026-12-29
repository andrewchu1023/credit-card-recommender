"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CARDS } from "@/lib/cards";
import { buildProfile, rank } from "@/lib/score";
import { AIRLINES, type Answers, type Category, type Result } from "@/lib/types";
import { Plastic } from "./Plastic";
import { Results } from "./Results";
import { CREDIT, FEE, GOAL, INCOME, MAX_MONTHLY, SPEND, type GoalChoice } from "./questions";

type Stage = "start" | "questions" | "loading" | "results";
interface Draft {
  credit: Answers["credit"] | null; income: Answers["income"] | null; spend: Partial<Record<Category, number>>;
  fee: Answers["fee"] | null; goals: GoalChoice[]; airline: Answers["airline"]; notes: string[];
}
const EMPTY: Draft = { credit: null, income: null, spend: {}, fee: null, goals: [], airline: null, notes: [] };
const LAST = 5;
const label = <T extends string>(list: [T, string][], v: T | null) => list.find(([k]) => k === v)?.[1];

function toAnswers(d: Draft): Answers {
  return {
    credit: d.credit ?? "unsure", income: d.income ?? "skip", spend: d.spend, fee: d.fee ?? "any",
    goals: d.goals.filter((g) => g !== "airline"), airline: d.goals.includes("airline") ? d.airline : null, notes: d.notes,
  };
}

export function Picker() {
  const [stage, setStage] = useState<Stage>("start");
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const set = (patch: Partial<Draft>) => { setError(null); setDraft((d) => ({ ...d, ...patch })); };

  // The same filter the server uses, so the number on the card is real.
  const fits = useMemo(() => (draft.credit ? rank(buildProfile(toAnswers(draft))).length : CARDS.length), [draft]);

  useEffect(() => {
    if (stage === "start") return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [stage, step]);

  async function search(next: Draft, back: Stage) {
    setDraft(next); setError(null); setStage("loading");
    try {
      const res = await fetch("/api/recommend", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(toAnswers(next)) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? "The search didn't finish. Try again.");
      setResult(data); setNote(""); setStage("results");
    } catch (e) {
      // Undo the added note so trying again doesn't send it twice.
      setDraft((d) => ({ ...d, notes: draft.notes }));
      setError(e instanceof TypeError ? "Can't reach the site. Check your internet and try again." : e instanceof Error ? e.message : "The search didn't finish. Try again.");
      setStage(back);
    }
  }

  function missing(): string | null {
    if (step === 0 && !draft.credit) return "Pick a score range, or choose Not sure.";
    if (step === 1 && !draft.income) return "Pick an income range, or choose Skip.";
    if (step === 2) {
      const picked = SPEND.filter(([c]) => c in draft.spend);
      if (!picked.length) return "Pick at least one thing you spend on.";
      const empty = picked.find(([c]) => !draft.spend[c]);
      if (empty) return `Type an amount for ${empty[1].toLowerCase()}, or tap an estimate.`;
    }
    if (step === 3 && !draft.fee) return "Pick one to keep going.";
    if (step === 4 && draft.goals.includes("airline") && !draft.airline) return "Choose the airline you fly.";
    return null;
  }
  function next(e: FormEvent) {
    e.preventDefault();
    const problem = missing();
    if (problem) return setError(problem);
    setError(null);
    if (step < LAST) return setStep(step + 1);
    void search({ ...draft, notes: note.trim() ? [note.trim()] : [] }, "questions");
  }
  function back() {
    setError(null);
    if (step === 0) setStage("start"); else setStep(step - 1);
  }
  function restart() { setDraft(EMPTY); setNote(""); setResult(null); setError(null); setStep(0); setStage("start"); }

  if (stage === "results" && result)
    return (
      <Results result={result} heading={heading} error={error} notesLeft={5 - draft.notes.length}
        onAdd={(text) => void search({ ...draft, notes: [...draft.notes, text] }, "results")}
        onEdit={() => { setNote(draft.notes.join(" ").slice(0, 300)); setDraft((d) => ({ ...d, notes: [] })); setError(null); setStep(0); setStage("questions"); }} onRestart={restart} />
    );

  const spent = SPEND.filter(([c]) => c in draft.spend).map(([, name]) => name);
  const answered = [draft.credit, draft.income, spent.length, draft.fee, draft.goals.length].filter(Boolean).length;
  const live = (
    <Plastic tone="green" petals={5 + answered * 2} wave={0.12 + answered * 0.035} top="Card Picker"
      number={<><b>{fits}</b> {fits === 1 ? "card fits" : "cards fit"}</>}>
      <dl>
        <Printed name="Score" value={label(CREDIT, draft.credit)} />
        <Printed name="Yearly fee" value={draft.fee === "any" ? "Any" : draft.fee === "firstYearFree" ? "First year free" : draft.fee === "0" ? "$0" : label(FEE, draft.fee)} />
        <Printed name="Spending" value={spent.length ? spent[0] + (spent.length > 1 ? ` + ${spent.length - 1}` : "") : undefined} />
      </dl>
    </Plastic>
  );

  if (stage === "start")
    return (
      <main className="start">
        <div>
          <h1>Find the credit card that fits you</h1>
          <p className="lead">Answer 6 quick questions and get your top 3 from {CARDS.length} real US cards.</p>
          <button className="primary" onClick={() => setStage("questions")}>Find my card</button>
          <p className="small">Free, with no sign-up.</p>
        </div>
        <div className="hero-card">{live}</div>
      </main>
    );

  if (stage === "loading")
    return (
      <main className="loading">
        <div className="shuffle" aria-hidden="true">{live}</div>
        <h1 ref={heading} tabIndex={-1} role="status">Comparing cards for you</h1>
        <p>This usually takes a few seconds.</p>
      </main>
    );

  return (
    <main className="ask">
      <aside>{live}<p className="sr" role="status">{fits} of {CARDS.length} cards fit your answers so far.</p></aside>
      <form onSubmit={next} noValidate>
        <p className="progress">Question {step + 1} of 6</p>
        {step === 0 && (
          <Question title="What's your credit score?" hint="A rough guess is fine." heading={heading}>
            <Choices type="radio" name="credit" list={CREDIT} chosen={[draft.credit]} onPick={(credit) => set({ credit })} />
          </Question>
        )}
        {step === 1 && (
          <Question title="What's your yearly income?" hint="Before taxes." heading={heading}>
            <Choices type="radio" name="income" list={INCOME} chosen={[draft.income]} onPick={(income) => set({ income })} />
          </Question>
        )}
        {step === 2 && (
          <Question title="What do you spend the most on?" hint="Pick up to 3. You can add more at the end." heading={heading}>
            <Choices type="checkbox" name="spend" list={SPEND.map(([c, n]) => [c, n])} chosen={Object.keys(draft.spend) as Category[]} max={3}
              onPick={(c) => { const spend = { ...draft.spend }; if (c in spend) delete spend[c]; else spend[c] = 0; set({ spend }); }} />
            {SPEND.some(([c]) => c in draft.spend) && (
              <div className="amounts">
                <h2>About how much a month?</h2>
                {SPEND.filter(([c]) => c in draft.spend).map(([c, name, usual, high]) => (
                  <Amount key={c} name={name} estimates={draft.income === "150" ? high : usual} hint={c === "flights" || c === "hotels" ? "Add up a whole year and divide by 12" : undefined} value={draft.spend[c] ?? 0} onChange={(v) => set({ spend: { ...draft.spend, [c]: v } })} />
                ))}
              </div>
            )}
          </Question>
        )}
        {step === 3 && (
          <Question title="Would you pay a yearly fee for better rewards?" hint="We subtract the fee before we compare cards." heading={heading}>
            <Choices type="radio" name="fee" list={FEE} chosen={[draft.fee]} onPick={(fee) => set({ fee })} />
          </Question>
        )}
        {step === 4 && (
          <Question title="What matters most to you?" hint="Tap any that apply, or go to the next question." heading={heading}>
            <Choices type="checkbox" name="goals" list={GOAL} chosen={draft.goals}
              onPick={(g) => set({ goals: draft.goals.includes(g) ? draft.goals.filter((x) => x !== g) : [...draft.goals, g] })} />
            {draft.goals.includes("airline") && (
              <label className="field">Which airline?
                <select value={draft.airline ?? ""} onChange={(e) => set({ airline: (e.target.value || null) as Draft["airline"] })}>
                  <option value="">Choose an airline</option>
                  {AIRLINES.map((a) => <option key={a}>{a}</option>)}
                </select>
              </label>
            )}
          </Question>
        )}
        {step === 5 && (
          <Question title="Did we miss anything?" hint="Optional" heading={heading}>
            <textarea aria-label="Did we miss anything?" rows={4} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="I spend about $150 a month on rideshare and transit" />
          </Question>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="nav">
          <button type="button" className="quiet" onClick={back}>Back</button>
          <button className="primary">{step === LAST ? "Show my top 3" : "Next"}</button>
        </div>
      </form>
    </main>
  );
}

function Printed({ name, value }: { name: string; value?: string }) {
  return <div><dt>{name}</dt><dd>{value ?? <span className="blank" />}</dd></div>;
}

function Question({ title, hint, heading, children }: { title: string; hint: string; heading: React.RefObject<HTMLHeadingElement | null>; children: ReactNode }) {
  return <><h1 ref={heading} tabIndex={-1}>{title}</h1><p className="hint">{hint}</p>{children}</>;
}

function Choices<T extends string>({ type, name, list, chosen, max = Infinity, onPick }: { type: "radio" | "checkbox"; name: string; list: [T, string][]; chosen: (T | null)[]; max?: number; onPick: (v: T) => void }) {
  return (
    <div className="choices" role={type === "radio" ? "radiogroup" : "group"} aria-label={name}>
      {list.map(([v, text]) => {
        const on = chosen.includes(v);
        return (
          <label key={v} className="choice">
            <input type={type} name={name} checked={on} disabled={!on && chosen.length >= max && type === "checkbox"} onChange={() => onPick(v)} />
            <span>{text}</span>
          </label>
        );
      })}
    </div>
  );
}

function Amount({ name, hint, estimates, value, onChange }: { name: string; hint?: string; estimates: number[]; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState("");
  const show = (n: number) => (n ? n.toLocaleString("en-US") : "");
  // Cents are dropped: "1,250.50" counts as 1250.
  const read = (t: string) => Math.min(MAX_MONTHLY, Number(t.split(".")[0].replace(/\D/g, "")));
  return (
    <div className="amount" role="group" aria-label={name}>
      <span>{name}{hint && <small>{hint}</small>}</span>
      <span className="money">$<input type="text" inputMode="numeric" autoComplete="off" aria-label={`${name}, dollars a month`} value={read(text) === value ? text : show(value)} placeholder="0" onBlur={() => setText(show(value))}
        onChange={(e) => { const t = e.target.value.replace(/[^\d.,]/g, ""); setText(t); onChange(read(t)); }} /></span>
      <div className="estimates">
        <span>Not sure?</span>
        {estimates.map((n) => <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(n)}>About ${n.toLocaleString("en-US")}</button>)}
      </div>
    </div>
  );
}

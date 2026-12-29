# Card Picker

Answer 6 quick questions and get your top 3 credit cards from a list of 80 real US cards.

Built with Next.js, TypeScript and the Claude API.

## Why I built it

Most "best credit card" lists are the same for everyone. Card Picker uses your own spending to estimate what each card would be worth to you after its yearly fee.

An AI model can get math wrong or make up card details. So here, code does the filtering and the math, and Claude only picks from a short list and explains its choices. Code then checks Claude's answer before anyone sees it.

## How it works

1. **Read the answers.** Claude turns a typed note like "I spend $150 a month on rideshare" into data.
2. **Filter.** Code removes cards that don't fit the person's credit score, fee limit or goals.
3. **Do the math.** Code estimates each card's yearly value and keeps the best 8.
4. **Pick.** Claude chooses 3 of the 8 and writes a short reason for each.
5. **Check.** Code rejects the answer if a card isn't on the list, a number isn't in the card's facts, or it promises approval. Claude gets one more try. If that fails too, the app shows the top 3 from the math.

This is an LLM app with a harness around it, not an agent: Claude has no tools and doesn't run in a loop.

### The math

```
yearly value  = rewards + perks you'd likely use - yearly fee
ranking value = yearly value + one-time extras / 3
```

One-time extras are the new card offer and any free first year. For someone who wants a big welcome bonus, they count in full. The values behind the math, such as the average cost of a checked bag, are in `lib/assumptions.ts` with their sources.

## Where things are

| Path | What it does |
|---|---|
| `app/` | The page, the styles and the API route |
| `components/` | The questions, the card design and the results |
| `data/` | The 80 cards, as JSON and CSV |
| `lib/harness.ts` | Runs the 5 steps in order |
| `lib/score.ts` | Filters and math |
| `lib/claude.ts` | The two Claude prompts |
| `lib/check.ts` | Checks Claude's answer |
| `lib/benefits.ts` | Turns card data into short benefits |
| `tests/` | Tests, including 10 pretend users |

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer and a Claude API key.

1. Install the packages:

   ```bash
   npm install
   ```

2. Make a file named `.env.local` next to `package.json`, with your key in it:

   ```
   ANTHROPIC_API_KEY=your-key
   ```

3. Start the app, then open http://localhost:3000:

   ```bash
   npm run dev
   ```

Never commit `.env.local`. Without a key, the app still works and shows the picks from the math.

In Windows PowerShell, type `npm.cmd` instead of `npm` if scripts are blocked.

## Tests

```bash
npm test            # uses a pretend Claude, so it's free
npm run test:live   # 10 pretend users with the real Claude, needs a key
```

The live test caught a problem that the other tests missed. A starter card made for people with no credit history was being suggested to people with low scores. I fixed the filter and added a test for it.

## Privacy

- The app doesn't save answers, and it doesn't send the credit score or income answers to Claude.
- Spending, goals and typed notes are sent to Claude.
- Company logos load from Google's icon service.

## Limits

- Results are estimates, not financial advice, and the bank decides who gets approved.
- Card details were last checked in December 2026 and can change.
- The math leaves out 5% categories that change every few months, extra first-year rates and bookings through a bank's travel site.
- Rent counts as $0 on cards that don't reward it, because paying rent by card usually costs about 3%.
- The limit of 10 searches every 10 minutes resets when the server restarts, so it slows abuse but doesn't fully stop it.

## Credits

Some card facts were checked against, and some rates taken from, [EarnRate](https://github.com/cwasley/earnrate) by Collin Wasley, licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), with changes. That data is for non-commercial use only.

The card designs are original. Logos and card names belong to their companies. This project isn't connected to any bank.

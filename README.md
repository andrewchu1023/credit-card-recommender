# Card Picker

An AI credit card recommender. Answer 6 short questions, and Card Picker shows you the best credit cards for you, ranked from a hand-checked list of 80 US cards.

![The Card Picker front page, with the Find my card button and logos of the card companies it compares](docs/screenshot.png)

## What you get

- **Every card that fits, ranked.** Up to 10 cards show on one page. More than 10 show 5 at a time, with page numbers.
- **A yearly value for each card.** It adds up the rewards and perks you'd likely use, then subtracts the yearly fee. You can open the full math.
- **Sign-up bonuses.** Each card shows its current offer and about what it's worth.
- **Premium card perks.** Cards that charge $95 a year or more list extras such as DashPass, airport lounges and travel credits.
- **A second look.** Add a note like "I spend $150 a month on rideshare", and it redoes the math.

It's free to use, with no sign-up.

## How it works

1. **Read** (Claude): turns typed notes into data. `lib/claude.ts`
2. **Filter and math** (code): removes cards that don't fit, then works out what each one is worth to you. `lib/score.ts`
3. **Recommend** (Claude): looks at the 8 highest-scoring cards, puts the best fits for you first and explains why. `lib/claude.ts`
4. **Check** (code): allows only cards from those 8, only numbers from the data, and no approval promises. If Claude gets it wrong twice, the math picks instead. `lib/check.ts`
5. **Show every match** (code): the rest of the matching cards follow, highest score first, so you can compare all your options. `lib/harness.ts` and `lib/pages.ts`

`lib/harness.ts` runs the steps in order. `app/api/recommend/route.ts` is the address the website calls. The pages are in `components/`.

It's a small LLM app, not an agent: Claude has no tools and doesn't run in a loop.

## Good to know

- **Privacy:** credit score and income are not sent to Claude or saved. Spending amounts, goals and typed notes are sent to Claude.
- **Ranking:** the score is the yearly value plus the sign-up bonus spread over 3 years, so a card with a big bonus can rank above one with a higher yearly value. If you pay rent or name an airline, the best card for that is moved near the top. The assumptions and their sources are in `lib/assumptions.ts`.
- **Income:** banks rarely publish income minimums, so income adds a warning about high fees but never removes a card.
- **Points:** they count as about 1 cent each, or the low end of published travel values if you want travel points.
- **Rent:** it counts as $0 on cards other than Bilt, because paying rent by card usually costs about 3%.
- **Not in the math:** rotating 5% categories, first-year boosts and portal bookings.
- **Number check:** it catches numbers that aren't in a card's facts. It can't catch a real number used in the wrong place.
- **Request limit:** it resets when the server restarts, so it slows abuse but doesn't stop it.

## Data

The card data is in `data/cards.json` and was last checked in December 2026. Offers and perks change, and many perks have end dates, so confirm with the bank before you apply. Cards with a `needsReview` note need another look.

`memberPerks` is the list of premium perks people see. The math uses `yearlyPerks` instead, which covers only credits most people could use.

Some facts were checked against, and some rates taken from, [EarnRate](https://github.com/cwasley/earnrate) card data by Collin Wasley, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), with changes. That data is for non-commercial use only.

## Disclaimer

This is an educational demo, not financial advice, and it isn't connected to any card company. The bank decides who gets approved. The card designs are drawn by this app and aren't the banks' real card art. Logos belong to their companies.

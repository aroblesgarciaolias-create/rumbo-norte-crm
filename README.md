# Rumbo Norte CRM

**Live app:** https://rumbo-norte-crm.vercel.app · All customer data in this project is invented.

## The business and the problem

Rumbo Norte is a small travel agency with one office and a website. Customers book online, in the office or over the phone, and many first meet us at a travel fair or through the newsletter. Each of these channels keeps its own list, so the same person can appear three times: with an email online, with only a phone number in the office, with only an email and a first name in the newsletter. Nobody knows it is the same traveller.

So the agency cannot answer simple questions: who travels every summer and should hear from us in March, which newsletter subscribers never booked, or how many customers it is actually allowed to email. Repeat customers are what keep a small agency alive, and today they are only noticed if someone in the office remembers their face.

This CRM puts every traveller under **one identifier minted by the CRM**, keeps the raw sources untouched, records why each row was joined to each person, and turns the result into audiences with a live count.

## The model in one picture

```mermaid
flowchart LR
  W[source_web_bookings<br/>email + phone] --> L
  O[source_office_bookings<br/>name + mobile, no email] --> L
  N[source_newsletter<br/>email only] --> L
  L[contact_source_link<br/>which row is which person, and why] --> C[contact<br/>one row per person, own ID]
  C --> I[interaction<br/>bookings and signups, with dates]
  C --> S[segment<br/>rules, not lists]
```

Details: [docs/data-model.md](docs/data-model.md).

## The identity rule in five lines

Values are normalised on a copy first (email lower case, phone with +34, name without accents, both date formats). Unreadable values become empty, never guessed.

1. Same email → same person, merged automatically.
2. No email, same phone → same person, merged automatically.
3. Same phone, different emails → merged but **flagged**: in a travel agency families often share one phone.
4. Same name and city, nothing else in common → **not merged**, sent to a review queue.
5. Nothing matched → a new person, and we count them.

**Result on the synthetic data:** of **714** source rows, 220 joined a person by email, 119 by phone, 16 were moved by a flagged phone merge (15 contacts merged), and 359 created a person, 15 of whom wait in the review queue. **714 rows → 359 customers.** Running the resolution a second time creates nothing (it is idempotent).

Checked against the answer key of the data generator ([docs/resolution-check.md](docs/resolution-check.md)): the data contains 339 real people. The CRM mixes two people in 5 contacts (all of them the family members sharing a phone that pass 3 flags) and leaves 23 people split, mostly people who gave the newsletter only an email and the office only a phone. Nothing connects those two; that is a business opportunity (ask office customers for their email), not a bug.

## The six quality numbers

Live on the Data quality page of the app. Values on 13 December 2026:

| Number | Value | Share |
|---|---|---|
| Contacts with a usable email | 277 of 359 | 77.2% |
| Contacts with email consent | 216 of 359 | 60.2% |
| Duplicates found and merged | 355 of 714 source rows | 49.7% |
| Source rows left unresolved (in review) | 15 of 714 source rows | 2.1% |
| Contacts with no interaction in 24 months | 79 of 359 | 22.0% |
| Contacts reachable on no channel | 11 of 359 | 3.1% |

What the business should do: only 60% of customers can legally receive an email, and almost all customers who exist only in the office file have no email at all. The cheapest growth action is to collect the email address (with consent) at the office desk.

## Activation

Two working segments and one journey trigger. See [docs/activation-plan.md](docs/activation-plan.md).

- **Summer reminder:** customers who usually travel June–September and have not booked next summer yet. Sent in March.
- **Prospects who never booked:** newsletter subscribers for more than 60 days with no booking. The only audience where a discount is justified.
- **Trigger, after the first trip:** 7 days after a first trip ends, ask for a review and suggest a second trip. 10% control group.

Consent is applied inside the database query of every audience and cannot be switched off from the interface. Exports contain only ID, first name, email, favourite trip type and usual month.

## What I would build next

1. A screen to resolve the review queue (merge or keep apart) and to undo a flagged merge, using `merged_from` in the link table.
2. Email capture at the office desk, so office-only customers become reachable.
3. Sending the trigger for real through an email tool, and the 6-month comparison against the control group.

## How it is built

Next.js (App Router, TypeScript, Tailwind) on Vercel, Supabase (Postgres), code on GitHub. AI was used throughout; see [docs/ai-log.md](docs/ai-log.md).

| Path | What it is |
|---|---|
| `supabase/schema.sql` | All tables, normalisation, identity resolution, derived attributes, segments, quality view, security |
| `supabase/seed.sql` | The synthetic source rows, generated from `/data` |
| `data/*.csv` | The three raw sources; `injected_defects.json` lists every defect put in on purpose |
| `scripts/generate-data.mjs` | Generates the data (deterministic) |
| `scripts/build-seed.mjs` | Turns the CSV files into `seed.sql` |
| `scripts/check-resolution.mjs` | Runs everything in an in-memory Postgres and checks it against the answer key |
| `app/` | The four screens plus overview and identity rule |

### Run it yourself

1. Create a Supabase project. In SQL Editor run `supabase/schema.sql`, then `supabase/seed.sql`.
2. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Project Settings → API). Never commit it.
3. `npm install && npm run dev`.

To regenerate the data: `node scripts/generate-data.mjs && node scripts/build-seed.mjs`. To check the resolution without Supabase: `node scripts/check-resolution.mjs`.

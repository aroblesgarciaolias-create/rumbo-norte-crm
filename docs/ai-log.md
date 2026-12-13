# AI log

Tool used: Claude (claude.ai), for explanations, the data generator, the SQL, the app code and first drafts of these documents. Every number in the README was checked with `scripts/check-resolution.mjs`, not taken from the AI.

## What I asked for and got straight away

- Explanations of what a CRM is for, from zero, and of each table in the model (why `contact_source_link` exists, why the email is not the key).
- The Next.js screens, the CSV export, the segment builder with a live count.
- A data generator that injects defects on purpose and writes down how many of each.

## What it got confidently wrong, and how I noticed

- **Its first business proposal did not fit the brief.** It suggested a large travel agency with a loyalty programme and tiers. The brief asks for something small enough to hold in your head and says three things done properly beat eight done badly. We dropped the loyalty programme.
- **A newsletter subscriber who later booked in the office with a new phone was never queued for review.** The first version of the resolution looked fine and reported its counts with confidence. Comparing every contact with the generator's answer key showed people split in two who should have been in the review queue. The cause: the newsletter only asks for a first name, so the record said "hugo" and the office row said "hugo castro", and pass 4 compares full names. Fix: a first name alone is upgraded to a full name with the same first name when one arrives. Review-queue rows went from 10 to 15.
- **The test data did not add up.** The generator picked the "homonym" people from customers who had already been given a second email or a family phone, so two defects landed on the same person and the counts could not be traced. Found in the same reconciliation; fixed by giving each defect its own people.
- **It assumed an older Next.js.** Version 16 turns on a new caching model by default that the first code did not follow; switched it off and made every page read live data.

## What I decided or fixed myself

- What a customer is: the person who books and pays, not the household (simpler to get right; travellers are a number on the booking).
- 18 months, not 12, for "lapsed", because people travel once a year.
- Pass 3 is flagged and not trusted: in a travel agency families share one phone. The answer key confirms it: the 5 contacts that wrongly mix two people all come from pass 3.
- Pass 4 never merges: two "Ana Pérez" in Alzira are not evidence of one person.
- The export only carries the five fields a campaign needs.

## One thing I understand now that I did not before

The hard part of a CRM is not storing customers but deciding who is the same customer, and writing that decision down. Leaving a person split is fixable later; mixing two people silently corrupts both histories. That is why the link table and the review queue matter more than the screens.

_(Draft: rewrite in your own words before handing in.)_

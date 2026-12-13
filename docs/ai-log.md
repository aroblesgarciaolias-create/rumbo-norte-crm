# AI log

**Tool used:** Claude (claude.ai), for the whole project. I had never built a CRM or written code. I used it as a tutor first and as a builder second: I did not let it build anything until I understood what was going to be built.

## How I worked with it

1. **Understanding before building.** Before any code, I asked it to explain every table of the model one at a time (the link table, the interactions, the segments) until I could say in my own words what each one is for. I asked it to explain in Spanish, from zero, step by step.
2. **Design on paper.** We went through Phase 0 together. The questions were the guide's; the answers were my decisions (below).
3. **Building.** The AI wrote the data generator, the SQL and the screens. I created the accounts (GitHub, Supabase, Vercel), ran the SQL in Supabase, set the environment variables and published the app myself, following its instructions click by click.
4. **Checking.** The AI checked the published pages it could read. The live count in the segment builder needs a real browser, so I tested it myself (it changes as you tick boxes). Every number in the README comes from `scripts/check-resolution.mjs` and the live app, not from the chat.

## What I decided

- **The business.** A travel agency, one of the options my teacher suggested in class, because the same customer comes back every year and books through several channels (web, office, phone). We kept it small, as the brief asks.
- **What a customer is.** The person who books and pays, not the household. The AI laid out both options; I went with the simpler one because it is easier to get right, and travellers stay as a number on each booking.
- **Only what the brief asks for.** I had asked for everything in a Word document; then I decided that if the brief does not ask for it, we do not make it, so the deliverables live in this repository. Same for extra triggers: the brief asks for one, so we did one properly.
- **18 months for "lapsed"**, because people travel once a year: with 12 we would call someone lost who simply has not booked this summer.
- **Pass 3 is flagged, pass 4 never merges.** In a travel agency a family often shares one phone, and two "Ana Pérez" in Alzira are not the same person.
- **The export carries only five fields.** A campaign does not need phones, cities or spend.

## What it got confidently wrong, and how it was caught

- **Its first business proposal did not fit the brief.** It suggested a large agency with a loyalty programme with tiers. Once the brief was on the table it was clear that was too much: we dropped the loyalty programme.
- **The identity resolution missed people and still reported its counts confidently.** The newsletter only asks for a first name, so a subscriber who later booked in the office with a new phone was stored as "hugo" and never compared with "hugo castro". This was caught by comparing every contact with the generator's answer key instead of trusting the counts. Fix: a first name alone is upgraded to a full name when one arrives. Review-queue rows went from 10 to 15.
- **The test data did not add up.** The generator put two defects on the same invented people, so the counts could not be traced. Same reconciliation, same fix: each defect gets its own people.
- **It assumed an older version of Next.js** and its first code did not follow version 16's default caching.

## Questions I asked that changed my understanding

- *"Why does the builder show 216 and not 359 with no filters?"* Because consent is applied inside every query and cannot be switched off: 216 is the ceiling of any email audience. That became the number I explain in the video.
- *"Is a segment a list?"* No, it is a saved rule that runs again every time it is opened.
- *"Is the trigger the action the video asks for?"* No: the video asks for one decision (the identity rule) and one number from the quality panel.

## One thing I understand now that I did not before

The hard part of a CRM is not storing customers but deciding who is the same customer, and writing that decision down. Leaving a person split can be fixed later; mixing two people silently corrupts both histories. That is why the link table and the review queue matter more than the screens.

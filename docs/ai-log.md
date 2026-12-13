# AI log

I used Claude for this whole project. I'd never built a CRM or written any code, so at the start I used it more like a teacher than a programmer. I didn't want it to build anything I couldn't explain, so before any code I asked it to go through the data model with me one table at a time, in Spanish and from zero. It took a while, but by the end I could say what each table was for without looking.

## What I decided

The travel agency was one of the ideas our teacher gave in class, and I liked it because people go back to an agency year after year and book in different ways (online, at the office, by phone). That's exactly the problem a CRM is supposed to fix.

Then I had to decide what a customer is. Claude explained two options: the person who books, or the whole family or group. I went with the person who books and pays. It's simpler, and the people travelling with them are just a number on each booking.

Some other choices were mine too. I picked 18 months to call someone "lapsed" instead of 12, because a lot of people only travel once a year, and with 12 months we'd lose someone who just hasn't booked their summer yet. I agreed with never merging two people only because they have the same name and city. And at one point I'd asked for everything in a Word document, but then I said that if the brief doesn't ask for something, we don't do it. That's why there's no Word file and only one trigger.

## What I did myself

Claude wrote the code, the SQL and the test data. I set up everything else. I made the GitHub, Supabase and Vercel accounts, ran the SQL in Supabase, added the keys in Vercel and published the app, going step by step and sending screenshots whenever I got stuck. I also tested the segment builder myself, because Claude couldn't check that the number changes live when you tick a box. It does.

## What it got wrong

Its first idea for the business was too big: a large agency with a loyalty programme and different customer levels. When we read the brief properly it didn't make sense, so we dropped it.

The bigger mistake was in the identity rule. The first version gave its numbers with total confidence, but it was missing some people. The newsletter only asks for a first name, so someone who signed up as "Hugo" and later booked in the office with a new phone number was never compared with "Hugo Castro". This wasn't me noticing it by reading the code. It came out when every contact was checked against the "answer key" of the test data instead of just trusting the totals. After the fix, the review queue went from 10 to 15 rows. The test data had a similar problem (two mistakes put on the same fake person, so the counts didn't add up), and the same check caught it.

## What I understand now

The question that helped me most was asking why the segment builder showed 216 people with no filters, and not 359. The answer is that consent is always applied and you can't turn it off, so 216 is the most people we could ever email. That's the number I talk about in the video.

But the main thing I learned is that the hard part of a CRM isn't storing customers, it's deciding who is the same customer and writing down why. If you leave someone split in two, you can fix it later. If you mix up two people, you've ruined both of their histories without noticing.

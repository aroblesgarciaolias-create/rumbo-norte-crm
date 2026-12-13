# AI log

I used Claude for this whole project. I'd never built a CRM or written any code, so at the start I used it more like a teacher than a programmer. I didn't want it to build anything I couldn't explain, so before any code I asked it to go through the data model with me one table at a time, in Spanish and from zero. It took a while, but by the end I could say what each table was for without looking.

## What I decided

The travel agency was one of the ideas mentioned in class, and I found it interesting because it has a lot to work with. People go back to the same agency year after year, they book in different ways (online, at the office, by phone), and they travel at different times of the year and for different reasons, like summer holidays, weekend trips or family trips. That means there's a lot of customer data spread across different channels, which is exactly the problem a CRM is supposed to fix.

Then I had to decide what a customer is. I had two options: the person who books, or the whole family or group. I went with the person who books and pays. It's simpler, and the people travelling with them are just a number on each booking.

I chose 18 months as the time after which a customer counts as "lapsed", because 12 months felt too short. A lot of people only travel once a year, so with 12 months we'd lose someone who just hasn't booked their summer yet. I also decided never to merge two people only because they have the same name and city.

## What I did myself

Claude wrote the code, the SQL and the test data. I set up everything else. I made the GitHub, Supabase and Vercel accounts, ran the SQL in Supabase, added the keys in Vercel and published the app, going step by step and sending screenshots whenever I got stuck. I also tested the segment builder myself, because Claude couldn't check that the number changes live when you tick a box. It does.

## What it got wrong

Its first idea for the business was too big: a large agency with a loyalty programme and different customer levels. When I read the brief properly, it didn't make sense, so I dropped it.

The bigger mistake was in the identity rule. The first version gave its numbers with total confidence, but it was missing some people. The newsletter only asks for a first name, so someone who signed up as "Hugo" and later booked in the office with a new phone number was never compared with "Hugo Castro". I didn't find this by reading the code. It came out when I checked every contact against the "answer key" of the test data instead of just trusting the totals. After the fix, the review queue went from 10 to 15 rows. The test data had a similar problem (two mistakes were put on the same fake person, so the counts didn't add up), and the same check caught it.

## What I understand now

The segment builder shows 216 people with no filters, not 359, because consent is always applied and can't be turned off. So 216 is the most people we could ever email, and that's the number I talk about in the video.

But the main thing I learned is that the hard part of a CRM isn't storing customers. First, you have to decide who is the same customer and write down why. If you leave someone split in two, you can fix it later. If you mix up two people, you've ruined both of their histories without noticing. Second, you have to decide what to do with all that information: which segments to create, which triggers to set up and which customers you actually want to send a message to. You can create as many segments and triggers as you want and combine a lot of different data, so the real work is choosing the ones that make sense for the business.

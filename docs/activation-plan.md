# Activation plan

All three audiences apply the same rule underneath: a usable email **and** email consent. It is written in the database function `segment_members`, not in the interface, so nobody can tick a box to include people without consent. Counts below are live in the app; values on 13 December 2026.

## Segment 1 · Summer reminder

Brief row: *bought a product with a known replacement cycle → replenishment reminder at the right moment*. For a travel agency the cycle is the yearly holiday.

| | |
|---|---|
| Rule | lifecycle is first_trip or repeat · usual travel month June, July, August or September · no trip already booked |
| Saved as | `{"lifecycle_stages":["first_trip","repeat"],"usual_months":[6,7,8,9],"exclude_upcoming_trip":true}` |
| Count | 36 |
| When | March, before they book elsewhere (their average lead time is shown on each record) |
| Message | "Same beach as last year, or something new?" with their favourite trip type |
| Excluded | anyone who already has a future departure; no consent |
| Success | share of the segment that books between March and May, compared with the same period last year |

## Segment 2 · Prospects who never booked

Brief row: *prospect with consent who never bought → conversion sequence. The only audience where a discount is justified.*

| | |
|---|---|
| Rule | lifecycle is prospect · newsletter signup more than 60 days ago |
| Saved as | `{"lifecycle_stages":["prospect"],"signed_up_more_than_days":60}` |
| Count | 58 |
| Message | first-booking discount on the trip type they said they were interested in |
| Excluded | anyone who booked (they are no longer prospects); unsubscribed |
| Success | conversion to a first booking within 90 days |

## Journey trigger · After the first trip

Brief row: *first purchase 30 days ago, no second → onboarding sequence. The second purchase is where the relationship actually starts.*

| | |
|---|---|
| Event that starts it | a customer's first trip ended 7 days ago (`return_date + 7 = today`, checked daily) |
| Who enters | exactly one booking, usable email, email consent |
| Who is excluded | anyone who already booked a second trip; no consent |
| Message | ask for a review of the trip, then suggest a second trip of the same type |
| Control group | 1 in 10 (contact ID ending in 0) receives nothing |
| How we know it worked | after 6 months, compare the share who booked a second trip in the "send" group with the control group |
| Built in the app | view `trigger_post_first_trip`, shown on the Segments page with everyone who entered in the last 30 days and their group |

## Export

The CSV contains only `contact_id, first_name, email, favourite_trip_type, usual_travel_month` (for prospects, who have no booking yet, the trip type is the interest they gave when signing up). An email campaign does not need phone numbers, cities, spend or travel history, so they stay in the CRM. Exporting everything is the easiest governance mistake to make and the easiest to avoid.

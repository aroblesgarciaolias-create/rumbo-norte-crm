# Data model

## What a customer is

For Rumbo Norte a customer is **the person who books and pays**. The people travelling with them are not separate customers; they are stored as a number on each booking (`travellers`). A prospect (someone who only signed up to the newsletter or met us at a fair) lives in the same table as a buyer, told apart by the lifecycle stage.

## Entities, keys and relationships

```mermaid
erDiagram
  contact ||--o{ contact_source_link : "is resolved from"
  contact ||--o{ interaction : "did"
  contact |o--o{ contact : "merged_into"
  contact_source_link }o--|| source_web_bookings : "row"
  contact_source_link }o--|| source_office_bookings : "row"
  contact_source_link }o--|| source_newsletter : "row"
  contact ||--o{ review_queue : "possible duplicate"
  contact {
    bigint contact_id PK "minted by the CRM, never changes"
    text email_norm UK "attribute, not the key"
    text phone_norm
    text display_name
    text city
    boolean consent_email
    text consent_source
    date consent_date
    bigint merged_into FK "set when merged; the row is kept"
  }
  contact_source_link {
    bigint link_id PK
    bigint contact_id FK
    text source_name
    bigint source_row_id "unique with source_name"
    int match_pass "1 to 5"
    text match_method "new, email, phone, phone_multi_email"
    numeric match_score
    boolean flagged
    bigint merged_from FK "makes a merge reversible"
  }
  interaction {
    bigint interaction_id PK
    bigint contact_id FK
    date occurred_at
    text type "booking or newsletter_signup"
    text destination
    text trip_type
    date departure_date
    date return_date
    int travellers
    numeric amount_eur
  }
  source_web_bookings { bigint row_id PK
    text booking_id
    text email
    text phone }
  source_office_bookings { bigint row_id PK
    text file_no
    text client_name
    text mobile }
  source_newsletter { bigint row_id PK
    text signup_id
    text email
    text status }
  segment { bigint segment_id PK
    jsonb criteria "the rule, never the rows" }
  review_queue { bigint review_id PK
    bigint new_contact_id FK
    bigint candidate_contact_id FK }
```

Said out loud:

- One contact has many interactions; one interaction belongs to exactly one contact.
- One contact has many source links; one source row resolves to at most one contact (`unique (source_name, source_row_id)`).
- The source tables never point at a contact. They are joined only through `contact_source_link`, because the join is a decision, and decisions get recorded.
- When two contacts turn out to be one person, the loser is kept with `merged_into` pointing at the survivor, so the old number still resolves.

## The three sources

| Source | One row is | Identifies a person by | Defects on purpose |
|---|---|---|---|
| `source_web_bookings` (394 rows) | an online booking | email + phone | mixed-case and padded emails, 25 empty emails, 15 exact duplicate rows, 12 people with a second email |
| `source_office_bookings` (172 rows) | a booking at the desk or by phone | name + mobile, **no email** | dd/mm/yyyy dates, phones written five ways, 8 phones typed into the name field, 10 people with a new phone |
| `source_newsletter` (148 rows) | a signup (web form, fair, Instagram) | email + first name only | 3 malformed emails, unsubscribes |

The full list with counts is in `data/injected_defects.json`.

## What we added for a travel agency

Each booking carries destination, trip type (the agency uses its Spanish catalogue names: playa, ciudad, aventura, circuito, nieve, crucero), departure date, nights, number of travellers and amount. From them the CRM computes, per person and never by hand (view `contact_profile`):

| Derived attribute | How | Why it matters |
|---|---|---|
| Usual travel month | most frequent departure month | time the reminder before they book |
| Favourite trip type | most frequent trip type | choose the content |
| Average lead time | departure − booking date | when to send |
| Usual group size | average travellers | family, couple or solo |
| Bookings, total spent, last booking | count, sum, max | recency, frequency, value |
| Next departure | first future departure | exclude people already booked |
| Lifecycle stage | see below | the funnel |

## Lifecycle

| Stage | Rule |
|---|---|
| prospect | no booking |
| first_trip | one booking, last one less than 18 months ago |
| repeat | two or more bookings, last one less than 18 months ago |
| lapsed | has booked, but not in the last 18 months |

18 months and not 12, because many people travel once a year.

## The identity rule

Normalisation (on a copy; sources are never changed; unreadable values become NULL instead of being guessed): email trimmed and lower case (Gmail dots and +tags are **not** removed); Spanish mobile with spaces, dashes and prefixes removed, stored as +34XXXXXXXXX; name lower case, accents removed, double spaces collapsed, NULL if it contains digits; dates read from yyyy-mm-dd or dd/mm/yyyy.

| Pass | Rule | Confidence | Action | Rows |
|---|---|---|---|---|
| 1 | Same normalised email | High | merge automatically | 220 |
| 2 | No email, same normalised phone | High | merge automatically | 119 |
| 3 | Same phone, different emails | Medium | merge and flag | 16 rows (15 contacts) |
| 4 | Same normalised name and city, nothing else in common | Low | **do not merge**, review queue | 15 |
| 5 | Nothing matched | – | new contact, counted | 359 rows created a person (including the 15 in review) |

714 source rows → 359 contacts. A row resolved by an earlier pass is never reconsidered, and a second run creates nothing.

Golden record: the first value seen wins, and later rows only fill gaps. One exception: a first name alone (all the newsletter asks for) is replaced by a full name with the same first name when one arrives. Without that, a newsletter subscriber who later booked in the office with a new phone could never reach the review queue.

Consent (email only): given by a newsletter subscription or the opt-in box on a web booking; an unsubscribe anywhere wins. Stored with its source and date.

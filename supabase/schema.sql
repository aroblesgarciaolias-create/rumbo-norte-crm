-- =====================================================================
-- Rumbo Norte CRM · database schema
-- Paste this whole file into Supabase → SQL Editor → Run.
-- Then paste supabase/seed.sql and run it.
--
-- Three kinds of table:
--   1. raw sources, untouched, exactly as they arrived (source_*)
--   2. the person (contact) and the link table that says which source row
--      became which person and by which rule (contact_source_link)
--   3. the things that happen (interaction)
-- plus review_queue, segment and resolution_run.
-- =====================================================================

-- ---------- 1. Raw sources (all text: we keep what arrived, defects included)

create table if not exists source_web_bookings (
  row_id           bigserial primary key,
  booking_id       text,
  full_name        text,
  email            text,
  phone            text,
  city             text,
  destination      text,
  trip_type        text,
  departure_date   text,
  nights           text,
  travellers       text,
  amount_eur       text,
  booked_at        text,
  marketing_opt_in text,
  loaded_at        timestamptz default now()
);

create table if not exists source_office_bookings (
  row_id         bigserial primary key,
  file_no        text,
  client_name    text,
  mobile         text,
  city           text,
  destination    text,
  trip_type      text,
  departure_date text,
  nights         text,
  travellers     text,
  amount_eur     text,
  booked_on      text,
  loaded_at      timestamptz default now()
);

create table if not exists source_newsletter (
  row_id       bigserial primary key,
  signup_id    text,
  email        text,
  first_name   text,
  origin       text,
  interest     text,
  signed_up_on text,
  status       text,
  loaded_at    timestamptz default now()
);

-- ---------- 2. The person, minted by the CRM

create table if not exists contact (
  contact_id     bigserial primary key,          -- our own identifier, never changes
  email_norm     text unique,                    -- normalised email: an attribute to find someone, not the key
  phone_norm     text,
  display_name   text,                           -- as first written, for display
  name_norm      text,                           -- lower case, no accents, for comparison only
  city           text,
  consent_email  boolean not null default false,
  consent_source text,
  consent_date   date,
  merged_into    bigint references contact(contact_id), -- a merged contact stays, pointing at the survivor
  created_at     timestamptz default now()
);

create table if not exists contact_source_link (
  link_id       bigserial primary key,
  contact_id    bigint not null references contact(contact_id),
  source_name   text not null,                   -- web_bookings | office_bookings | newsletter
  source_row_id bigint not null,                 -- row_id in that source table
  source_ref    text,                            -- the source's own id (booking_id, file_no, signup_id)
  match_pass    int not null,                    -- which pass resolved it (1..5)
  match_method  text not null,                   -- new | email | phone | phone_multi_email
  match_score   numeric not null,
  flagged       boolean not null default false,  -- true = merged but needs a human look
  merged_from   bigint references contact(contact_id), -- set when the row was moved by a merge (makes it reversible)
  created_at    timestamptz default now(),
  unique (source_name, source_row_id)            -- one source row resolves to at most one person
);

create table if not exists review_queue (
  review_id            bigserial primary key,
  source_name          text not null,
  source_row_id        bigint not null,
  new_contact_id       bigint references contact(contact_id), -- the contact the row became (kept separate)
  candidate_contact_id bigint references contact(contact_id), -- who it might be
  reason               text not null,
  status               text not null default 'pending',
  created_at           timestamptz default now(),
  unique (source_name, source_row_id, candidate_contact_id)
);

-- ---------- 3. The things that happen

create table if not exists interaction (
  interaction_id bigserial primary key,
  contact_id     bigint not null references contact(contact_id),
  occurred_at    date not null,
  type           text not null,                  -- booking | newsletter_signup
  channel        text,                           -- web | office | web form, fair...
  source_name    text not null,
  source_ref     text not null,
  destination    text,
  trip_type      text,
  departure_date date,
  return_date    date,
  nights         int,
  travellers     int,
  amount_eur     numeric,
  unique (source_name, source_ref)               -- an exact duplicate row never becomes two bookings
);

-- ---------- Segments are rules, not lists

create table if not exists segment (
  segment_id  bigserial primary key,
  name        text not null,
  description text,
  criteria    jsonb not null,                    -- the definition is saved, never the rows
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

create table if not exists resolution_run (
  run_id     bigserial primary key,
  ran_at     timestamptz default now(),
  result     jsonb
);

-- =====================================================================
-- Normalisation: pure functions. They return NULL when the value is
-- unusable instead of guessing. The source tables are never changed.
-- =====================================================================

create or replace function norm_email(raw text) returns text
language sql immutable as $$
  select case
    when lower(btrim(raw)) ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'
      then lower(btrim(raw))
    else null end;
  -- Decision: we do NOT strip Gmail dots or +tags. Too clever, and wrong for non-Gmail domains.
$$;

create or replace function norm_phone(raw text) returns text
language sql immutable as $$
  with d as (select regexp_replace(coalesce(raw, ''), '[\s\-\(\)\.]', '', 'g') as v),
       e as (select case when v like '+34%' then substr(v, 4)
                         when v like '0034%' then substr(v, 5)
                         else v end as v from d)
  select case when v ~ '^[67][0-9]{8}$' then '+34' || v else null end from e;
  -- Spanish mobiles only. Anything else is NULL, not "fixed".
$$;

create or replace function norm_name(raw text) returns text
language sql immutable as $$
  select case
    when raw is null or raw ~ '[0-9]' then null          -- a phone typed into the name field is not a name
    when btrim(raw) = '' then null
    else regexp_replace(
           translate(lower(btrim(raw)), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc'),
           '\s+', ' ', 'g')
  end;
$$;

create or replace function parse_date_any(raw text) returns date
language sql immutable as $$
  select case
    when btrim(raw) ~ '^\d{4}-\d{2}-\d{2}$' then to_date(btrim(raw), 'YYYY-MM-DD')
    when btrim(raw) ~ '^\d{2}/\d{2}/\d{4}$' then to_date(btrim(raw), 'DD/MM/YYYY')
    else null end;
$$;

create or replace function parse_int(raw text) returns int
language sql immutable as $$
  select case when btrim(raw) ~ '^\d+$' then btrim(raw)::int else null end;
$$;

-- All three sources, normalised into one comparable shape (a view: nothing is copied).
create or replace view staged_row as
  select 'web_bookings'::text as source_name, row_id as source_row_id, booking_id as source_ref,
         norm_email(email) as email_norm, norm_phone(phone) as phone_norm,
         norm_name(full_name) as name_norm, nullif(regexp_replace(btrim(full_name), '\s+', ' ', 'g'), '') as display_name,
         nullif(btrim(city), '') as city,
         parse_date_any(booked_at) as occurred_at
  from source_web_bookings
  union all
  select 'office_bookings', row_id, file_no,
         null, norm_phone(mobile),
         norm_name(client_name), nullif(regexp_replace(btrim(client_name), '\s+', ' ', 'g'), ''),
         nullif(btrim(city), ''),
         parse_date_any(booked_on)
  from source_office_bookings
  union all
  select 'newsletter', row_id, signup_id,
         norm_email(email), null,
         norm_name(first_name), nullif(btrim(first_name), ''),
         null,
         parse_date_any(signed_up_on)
  from source_newsletter;

-- Golden record rule for names: fill an empty name, or replace a first name
-- alone (the newsletter only asks for one) with a full name. Never overwrite
-- one full name with another.
create or replace function better_name(current_norm text, incoming_norm text) returns boolean
language sql immutable as $$
  select incoming_norm is not null
     and (current_norm is null
          or (position(' ' in current_norm) = 0 and position(' ' in incoming_norm) > 0
              and split_part(incoming_norm, ' ', 1) = current_norm));
$$;

-- Follow merged_into to the surviving contact.
create or replace function resolve_contact(c bigint) returns bigint
language plpgsql stable as $$
declare cur bigint := c; nxt bigint;
begin
  loop
    select merged_into into nxt from contact where contact_id = cur;
    exit when nxt is null;
    cur := nxt;
  end loop;
  return cur;
end $$;

-- =====================================================================
-- Identity resolution. Five passes, strongest signal first.
-- A source row resolved in an earlier pass (or an earlier run) is never
-- reconsidered, so running this twice creates nothing new (idempotent).
-- =====================================================================

create or replace function run_resolution() returns jsonb
language plpgsql as $$
declare
  r record;
  c bigint;
  g record;
  winner bigint;
  n1 int := 0; n2 int := 0; n3 int := 0; n4 int := 0; n5 int := 0; nmatched5 int := 0;
  result jsonb;
begin
  -- PASS 1 · exact normalised email → merge automatically
  for r in
    select s.* from staged_row s
    where s.email_norm is not null
      and not exists (select 1 from contact_source_link l where l.source_name = s.source_name and l.source_row_id = s.source_row_id)
    order by s.occurred_at nulls last, s.source_name, s.source_row_id
  loop
    select contact_id into c from contact where email_norm = r.email_norm;
    if c is not null then
      c := resolve_contact(c);
      insert into contact_source_link (contact_id, source_name, source_row_id, source_ref, match_pass, match_method, match_score)
      values (c, r.source_name, r.source_row_id, r.source_ref, 1, 'email', 1.0);
      -- fill gaps in the golden record, never overwrite
      update contact set phone_norm = coalesce(phone_norm, r.phone_norm),
                         city = coalesce(city, r.city),
                         display_name = case when better_name(name_norm, r.name_norm) then r.display_name else display_name end,
                         name_norm = case when better_name(name_norm, r.name_norm) then r.name_norm else name_norm end
      where contact_id = c;
      n1 := n1 + 1;
    else
      insert into contact (email_norm, phone_norm, display_name, name_norm, city)
      values (r.email_norm, r.phone_norm, r.display_name, r.name_norm, r.city)
      returning contact_id into c;
      insert into contact_source_link (contact_id, source_name, source_row_id, source_ref, match_pass, match_method, match_score)
      values (c, r.source_name, r.source_row_id, r.source_ref, 1, 'new', 1.0);
      n5 := n5 + 1;
    end if;
  end loop;

  -- PASS 2 · no email, exact normalised phone → merge automatically
  for r in
    select s.* from staged_row s
    where s.email_norm is null and s.phone_norm is not null
      and not exists (select 1 from contact_source_link l where l.source_name = s.source_name and l.source_row_id = s.source_row_id)
    order by s.occurred_at nulls last, s.source_name, s.source_row_id
  loop
    select contact_id into c from contact
    where phone_norm = r.phone_norm and merged_into is null
    order by contact_id limit 1;
    if c is not null then
      insert into contact_source_link (contact_id, source_name, source_row_id, source_ref, match_pass, match_method, match_score)
      values (c, r.source_name, r.source_row_id, r.source_ref, 2, 'phone', 1.0);
      update contact set city = coalesce(city, r.city),
                         display_name = case when better_name(name_norm, r.name_norm) then r.display_name else display_name end,
                         name_norm = case when better_name(name_norm, r.name_norm) then r.name_norm else name_norm end
      where contact_id = c;
      n2 := n2 + 1;
    end if;
  end loop;

  -- PASS 3 · same phone, different emails → merge and FLAG
  -- (in a travel agency a family often shares one phone, so a human should look)
  for g in
    select phone_norm, min(contact_id) as keep_id
    from contact
    where merged_into is null and phone_norm is not null
    group by phone_norm
    having count(*) > 1
  loop
    winner := g.keep_id;
    for c in select contact_id from contact
             where phone_norm = g.phone_norm and merged_into is null and contact_id <> winner
    loop
      update contact set merged_into = winner where contact_id = c;
      update contact_source_link
         set contact_id = winner, merged_from = c, match_pass = 3,
             match_method = 'phone_multi_email', match_score = 0.7, flagged = true
       where contact_id = c;
      get diagnostics nmatched5 = row_count;
      n3 := n3 + nmatched5;
    end loop;
  end loop;

  -- PASS 4 + 5 · everything still unresolved.
  -- A phone seen earlier in this same pass still matches (pass 2 rule).
  -- Otherwise the row becomes its own contact (pass 5). If a contact with the
  -- same normalised name AND city exists, it goes to the review queue (pass 4):
  -- we never merge on names automatically.
  for r in
    select s.* from staged_row s
    where not exists (select 1 from contact_source_link l where l.source_name = s.source_name and l.source_row_id = s.source_row_id)
    order by s.occurred_at nulls last, s.source_name, s.source_row_id
  loop
    c := null;
    if r.phone_norm is not null then
      select contact_id into c from contact where phone_norm = r.phone_norm and merged_into is null order by contact_id limit 1;
    end if;
    if c is not null then
      insert into contact_source_link (contact_id, source_name, source_row_id, source_ref, match_pass, match_method, match_score)
      values (c, r.source_name, r.source_row_id, r.source_ref, 2, 'phone', 1.0);
      n2 := n2 + 1;
    else
      insert into contact (email_norm, phone_norm, display_name, name_norm, city)
      values (r.email_norm, r.phone_norm, r.display_name, r.name_norm, r.city)
      returning contact_id into c;
      insert into contact_source_link (contact_id, source_name, source_row_id, source_ref, match_pass, match_method, match_score)
      values (c, r.source_name, r.source_row_id, r.source_ref, 5, 'new', 1.0);
      n5 := n5 + 1;
      if r.name_norm is not null and r.city is not null then
        insert into review_queue (source_name, source_row_id, new_contact_id, candidate_contact_id, reason)
        select r.source_name, r.source_row_id, c, k.contact_id, 'same name and city, no email or phone in common'
        from contact k
        where k.merged_into is null and k.contact_id <> c
          and k.name_norm = r.name_norm and lower(k.city) = lower(r.city)
        on conflict do nothing;
        if found then n4 := n4 + 1; end if;
      end if;
    end if;
  end loop;

  perform refresh_interactions();
  perform refresh_consent();

  result := jsonb_build_object(
    'this_run', jsonb_build_object(
      'pass1_email', n1, 'pass2_phone', n2, 'pass3_flagged_rows', n3,
      'pass4_queued_rows', n4, 'pass5_new_contacts', n5),
    'totals', (select to_jsonb(t) from resolution_summary t)
  );
  insert into resolution_run (result) values (result);
  return result;
end $$;

-- Interactions are derived from the source rows through the link table.
-- Upsert: re-running never duplicates, and a merge re-points them to the survivor.
create or replace function refresh_interactions() returns void
language plpgsql as $$
begin
  insert into interaction (contact_id, occurred_at, type, channel, source_name, source_ref,
                           destination, trip_type, departure_date, return_date, nights, travellers, amount_eur)
  select distinct on (l.source_name, w.booking_id)
         resolve_contact(l.contact_id), parse_date_any(w.booked_at), 'booking', 'web', l.source_name, w.booking_id,
         btrim(w.destination), lower(btrim(w.trip_type)), parse_date_any(w.departure_date),
         parse_date_any(w.departure_date) + parse_int(w.nights), parse_int(w.nights), parse_int(w.travellers),
         nullif(btrim(w.amount_eur), '')::numeric
  from contact_source_link l join source_web_bookings w on l.source_name = 'web_bookings' and w.row_id = l.source_row_id
  where parse_date_any(w.booked_at) is not null
  order by l.source_name, w.booking_id, w.row_id
  on conflict (source_name, source_ref) do update set contact_id = excluded.contact_id;

  insert into interaction (contact_id, occurred_at, type, channel, source_name, source_ref,
                           destination, trip_type, departure_date, return_date, nights, travellers, amount_eur)
  select distinct on (l.source_name, o.file_no)
         resolve_contact(l.contact_id), parse_date_any(o.booked_on), 'booking', 'office', l.source_name, o.file_no,
         btrim(o.destination), lower(btrim(o.trip_type)), parse_date_any(o.departure_date),
         parse_date_any(o.departure_date) + parse_int(o.nights), parse_int(o.nights), parse_int(o.travellers),
         nullif(btrim(o.amount_eur), '')::numeric
  from contact_source_link l join source_office_bookings o on l.source_name = 'office_bookings' and o.row_id = l.source_row_id
  where parse_date_any(o.booked_on) is not null
  order by l.source_name, o.file_no, o.row_id
  on conflict (source_name, source_ref) do update set contact_id = excluded.contact_id;

  insert into interaction (contact_id, occurred_at, type, channel, source_name, source_ref, trip_type)
  select distinct on (l.source_name, n.signup_id)
         resolve_contact(l.contact_id), parse_date_any(n.signed_up_on), 'newsletter_signup', btrim(n.origin), l.source_name, n.signup_id,
         lower(btrim(n.interest))
  from contact_source_link l join source_newsletter n on l.source_name = 'newsletter' and n.row_id = l.source_row_id
  where parse_date_any(n.signed_up_on) is not null
  order by l.source_name, n.signup_id, n.row_id
  on conflict (source_name, source_ref) do update set contact_id = excluded.contact_id;
end $$;

-- Consent for email, from the sources that can give it.
-- An explicit unsubscribe anywhere wins over any older opt-in.
create or replace function refresh_consent() returns void
language plpgsql as $$
begin
  with ev as (
    select resolve_contact(l.contact_id) as contact_id, 'newsletter'::text as src,
           parse_date_any(n.signed_up_on) as d, btrim(lower(n.status)) = 'subscribed' as yes,
           btrim(lower(n.status)) = 'unsubscribed' as no
    from contact_source_link l join source_newsletter n on l.source_name = 'newsletter' and n.row_id = l.source_row_id
    union all
    select resolve_contact(l.contact_id), 'web booking opt-in',
           parse_date_any(w.booked_at), btrim(lower(w.marketing_opt_in)) = 'yes', false
    from contact_source_link l join source_web_bookings w on l.source_name = 'web_bookings' and w.row_id = l.source_row_id
  ), agg as (
    select contact_id,
           bool_or(yes) and not bool_or(no) as ok,
           (array_agg(src order by d) filter (where yes))[1] as src,
           min(d) filter (where yes) as d
    from ev group by contact_id
  )
  update contact c
     set consent_email = coalesce(a.ok, false),
         consent_source = case when a.ok then a.src end,
         consent_date = case when a.ok then a.d end
    from agg a
   where c.contact_id = a.contact_id;
end $$;

-- =====================================================================
-- Derived attributes: computed from the data, never typed in.
-- A view, so they are always current (the lifecycle depends on today's date).
-- =====================================================================

create or replace view contact_profile as
with b as (
  select contact_id,
         count(*)                                   as bookings_count,
         sum(amount_eur)                            as total_spent_eur,
         min(occurred_at)                           as first_booking_at,
         max(occurred_at)                           as last_booking_at,
         round(avg(departure_date - occurred_at))   as avg_lead_days,
         round(avg(travellers), 1)                  as avg_travellers,
         min(departure_date) filter (where departure_date > current_date) as next_departure,
         mode() within group (order by trip_type)   as fav_trip_type,
         mode() within group (order by extract(month from departure_date)::int) as usual_travel_month
  from interaction where type = 'booking' group by contact_id
), a as (
  select contact_id,
         max(occurred_at) as last_interaction_at,
         min(occurred_at) filter (where type = 'newsletter_signup') as newsletter_signup_at,
         (array_agg(source_name order by occurred_at, interaction_id))[1] as first_source
  from interaction group by contact_id
)
select c.contact_id, c.display_name, c.email_norm, c.phone_norm, c.city,
       c.consent_email, c.consent_source, c.consent_date, c.merged_into, c.created_at,
       coalesce(b.bookings_count, 0)  as bookings_count,
       coalesce(b.total_spent_eur, 0) as total_spent_eur,
       b.first_booking_at, b.last_booking_at, b.avg_lead_days, b.avg_travellers,
       b.next_departure, b.fav_trip_type, b.usual_travel_month,
       a.last_interaction_at, a.newsletter_signup_at, a.first_source,
       case
         when coalesce(b.bookings_count, 0) = 0 then 'prospect'
         when b.last_booking_at < current_date - interval '18 months' then 'lapsed'
         when b.bookings_count = 1 then 'first_trip'
         else 'repeat'
       end as lifecycle_stage
from contact c
left join b on b.contact_id = c.contact_id
left join a on a.contact_id = c.contact_id;

-- =====================================================================
-- Segments. The consent rule lives HERE, at the bottom of the query,
-- not in the interface: no criteria can switch it off.
-- =====================================================================

create or replace function segment_members(criteria jsonb) returns setof contact_profile
language sql stable as $$
  select p.* from contact_profile p
  where p.merged_into is null
    and p.consent_email                       -- always on
    and p.email_norm is not null              -- always on
    and (criteria->'lifecycle_stages' is null or jsonb_array_length(criteria->'lifecycle_stages') = 0
         or p.lifecycle_stage in (select jsonb_array_elements_text(criteria->'lifecycle_stages')))
    and (criteria->'usual_months' is null or jsonb_array_length(criteria->'usual_months') = 0
         or p.usual_travel_month in (select (jsonb_array_elements_text(criteria->'usual_months'))::int))
    and (coalesce(criteria->>'fav_trip_type', '') = '' or p.fav_trip_type = criteria->>'fav_trip_type')
    and (criteria->>'min_bookings' is null or p.bookings_count >= (criteria->>'min_bookings')::int)
    and (criteria->>'max_bookings' is null or p.bookings_count <= (criteria->>'max_bookings')::int)
    and (criteria->>'min_spent' is null or p.total_spent_eur >= (criteria->>'min_spent')::numeric)
    and (criteria->>'signed_up_more_than_days' is null
         or p.newsletter_signup_at <= current_date - (criteria->>'signed_up_more_than_days')::int)
    and (coalesce(criteria->>'first_source', '') = '' or p.first_source = criteria->>'first_source')
    and (coalesce((criteria->>'exclude_upcoming_trip')::boolean, false) = false or p.next_departure is null)
$$;

create or replace function segment_count(criteria jsonb) returns bigint
language sql stable as $$ select count(*) from segment_members(criteria) $$;

-- Journey trigger · after the first trip.
-- Event: a customer's FIRST and only trip ended 7 days ago (runs daily).
-- The screen shows everyone who entered in the last 30 days.
-- Control group: contact_id ending in 0 (10%) receives nothing.
create or replace view trigger_post_first_trip as
select p.contact_id, p.display_name, p.email_norm, i.destination, i.trip_type, i.return_date,
       i.return_date + 7 as entered_on,
       case when p.contact_id % 10 = 0 then 'control' else 'send' end as test_group
from contact_profile p
join interaction i on i.contact_id = p.contact_id and i.type = 'booking'
where p.merged_into is null
  and p.consent_email and p.email_norm is not null
  and p.bookings_count = 1                     -- excluded: anyone who already booked a second trip
  and i.return_date + 7 between current_date - 30 and current_date;

-- =====================================================================
-- Counts for the identity rule and the data quality panel.
-- =====================================================================

create or replace view resolution_summary as
select
  (select count(*) from staged_row)                                             as source_rows,
  (select count(*) from contact_source_link where match_method = 'new')         as rows_created_person,
  (select count(*) from contact_source_link where match_method = 'email')       as rows_matched_email,
  (select count(*) from contact_source_link where match_method = 'phone')       as rows_matched_phone,
  (select count(*) from contact_source_link where flagged)                      as rows_flagged,
  (select count(distinct merged_from) from contact_source_link where flagged)   as contacts_merged_flagged,
  (select count(distinct (source_name, source_row_id)) from review_queue where status = 'pending') as rows_in_review,
  (select count(*) from contact where merged_into is null)                      as active_contacts;

create or replace view data_quality as
with t as (select count(*)::numeric as n from contact where merged_into is null),
     s as (select count(*)::numeric as n from staged_row)
select 1 as ord, 'Contacts with a usable email' as metric,
       (select count(*) from contact where merged_into is null and email_norm is not null) as value,
       (select n from t) as denominator, 'contacts' as of_what
union all
select 2, 'Contacts with email consent',
       (select count(*) from contact where merged_into is null and email_norm is not null and consent_email),
       (select n from t), 'contacts'
union all
select 3, 'Duplicates found and merged',
       (select n from s) - (select count(*) from contact where merged_into is null),
       (select n from s), 'source rows'
union all
select 4, 'Source rows left unresolved (in review)',
       (select count(distinct (source_name, source_row_id)) from review_queue where status = 'pending'),
       (select n from s), 'source rows'
union all
select 5, 'Contacts with no interaction in 24 months',
       (select count(*) from contact_profile where merged_into is null
          and (last_interaction_at is null or last_interaction_at < current_date - interval '24 months')),
       (select n from t), 'contacts'
union all
select 6, 'Contacts reachable on no channel',
       (select count(*) from contact where merged_into is null and email_norm is null and phone_norm is null),
       (select n from t), 'contacts';

-- =====================================================================
-- Starter segments (definitions only).
-- =====================================================================

insert into segment (name, description, criteria)
select 'Summer reminder',
       'Customers who usually travel June to September and have not booked next summer yet. Send in March.',
       '{"lifecycle_stages":["first_trip","repeat"],"usual_months":[6,7,8,9],"exclude_upcoming_trip":true}'::jsonb
where not exists (select 1 from segment where name = 'Summer reminder');

insert into segment (name, description, criteria)
select 'Prospects who never booked',
       'Newsletter subscribers for more than 60 days who never booked. The only audience where a discount is justified.',
       '{"lifecycle_stages":["prospect"],"signed_up_more_than_days":60}'::jsonb
where not exists (select 1 from segment where name = 'Prospects who never booked');

-- =====================================================================
-- Security. The app talks to the database only from the server, with the
-- secret key. Row Level Security is ON with no policies, so the public
-- (anon) key can read nothing.
-- =====================================================================

alter table source_web_bookings    enable row level security;
alter table source_office_bookings enable row level security;
alter table source_newsletter      enable row level security;
alter table contact                enable row level security;
alter table contact_source_link    enable row level security;
alter table review_queue           enable row level security;
alter table interaction            enable row level security;
alter table segment                enable row level security;
alter table resolution_run         enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema public to service_role;
    grant all on all tables in schema public to service_role;
    grant all on all sequences in schema public to service_role;
    grant execute on all functions in schema public to service_role;
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function run_resolution() from public, anon, authenticated;
    revoke execute on function refresh_interactions() from public, anon, authenticated;
    revoke execute on function refresh_consent() from public, anon, authenticated;
    revoke select on contact_profile, staged_row, trigger_post_first_trip, resolution_summary, data_quality from anon, authenticated;
  end if;
end $$;

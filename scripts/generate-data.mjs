// Generates the three synthetic source files for the Rumbo Norte CRM.
// All people, emails and phone numbers are invented.
// Deterministic: same seed -> same files, so the numbers in the README are reproducible.
//
// Usage: node scripts/generate-data.mjs
// Output: data/web_bookings.csv, data/office_bookings.csv, data/newsletter.csv,
//         data/injected_defects.json (the ground truth for every defect we put in on purpose)

import { writeFileSync, mkdirSync } from "node:fs";

// ---------- deterministic random ----------
let seed = 20261213;
function rand() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const chance = (p) => rand() < p;

// ---------- vocab ----------
const FIRST = ["Laura","María","Lucía","Carmen","Ana","Marta","Paula","Elena","Sara","Julia","Irene","Nuria","Alba","Cristina","Raquel","Silvia","Rocío","Inés","Clara","Noelia",
  "Javier","Carlos","David","Pablo","Sergio","Jorge","Álvaro","Rubén","Andrés","Miguel","Iván","Óscar","Adrián","Héctor","Raúl","Víctor","Marcos","Tomás","Hugo","Joaquín"];
const LAST = ["García","Martínez","López","Sánchez","Pérez","Gómez","Martín","Jiménez","Ruiz","Hernández","Díaz","Moreno","Muñoz","Álvarez","Romero","Alonso","Gutiérrez","Navarro",
  "Torres","Domínguez","Vázquez","Ramos","Gil","Ramírez","Serrano","Blanco","Molina","Morales","Suárez","Ortega","Delgado","Castro","Ortiz","Rubio","Marín","Sanz","Núñez","Iglesias","Medina","Garrido"];
const CITIES = ["Valencia","Valencia","Valencia","Valencia","Torrent","Paterna","Gandia","Sagunto","Mislata","Burjassot","Alzira","Castellón"];
const DOMAINS = ["gmail.com","gmail.com","gmail.com","hotmail.com","outlook.es","yahoo.es","icloud.com"];

const TRIPS = {
  playa:    { dest: ["Menorca","Mallorca","Ibiza","Tenerife","Lanzarote","Gran Canaria","Algarve","Creta","Cancún","Punta Cana"], months: [6,7,8,9], nights: [5,10], ppn: [70,140] },
  ciudad:   { dest: ["Roma","París","Londres","Lisboa","Praga","Ámsterdam","Berlín","Viena","Budapest","Nueva York"], months: [3,4,5,10,11,12], nights: [2,5], ppn: [90,170] },
  aventura: { dest: ["Islandia","Costa Rica","Marruecos","Noruega","Perú","Tailandia"], months: [4,5,6,9,10], nights: [7,14], ppn: [110,190] },
  circuito: { dest: ["Japón","Egipto","Italia","Grecia","Turquía","Escocia"], months: [4,5,9,10], nights: [7,12], ppn: [120,200] },
  nieve:    { dest: ["Andorra","Baqueira","Sierra Nevada","Alpes"], months: [12,1,2,3], nights: [2,6], ppn: [100,180] },
  crucero:  { dest: ["Crucero Mediterráneo","Crucero Fiordos","Crucero Caribe"], months: [5,6,7,8,9], nights: [7,10], ppn: [90,150] },
};
const TYPES = Object.keys(TRIPS);
const TODAY = new Date("2026-12-13T00:00:00Z");

// ---------- helpers ----------
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const dmy = (d) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const strip = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const slug = (s) => strip(s).toLowerCase().replace(/[^a-z]/g, "");

const usedPhones = new Set();
function newPhone() {
  let p;
  do { p = `${pick(["6","6","6","7"])}${int(10000000, 99999999)}`; } while (usedPhones.has(p));
  usedPhones.add(p);
  return p;
}
const usedEmails = new Set();
function newEmail(first, last) {
  const patterns = [
    () => `${slug(first)}.${slug(last)}`,
    () => `${slug(first)}${slug(last)}${int(1, 99)}`,
    () => `${slug(first)[0]}${slug(last)}`,
    () => `${slug(first)}_${slug(last)}${int(70, 99)}`,
  ];
  let e;
  do { e = `${pick(patterns)()}@${pick(DOMAINS)}`; } while (usedEmails.has(e));
  usedEmails.add(e);
  return e;
}

// ---------- defect counters (ground truth) ----------
const defects = {
  mixed_case_or_spaced_emails: 0,
  name_written_differently: 0,
  phone_written_differently: 0,
  empty_email_in_web_booking: 0,
  second_email_same_phone_persons: 0,
  family_shared_phone_pairs: 0,
  phone_typed_into_name_field: 0,
  exact_duplicate_rows: 0,
  changed_phone_in_office_persons: 0,
  homonym_pairs_same_city: 0,
  invalid_newsletter_emails: 0,
};

// format variations (we count how many rows got a non-canonical form)
function writeEmail(e) {
  if (chance(0.3)) {
    defects.mixed_case_or_spaced_emails++;
    const v = pick([0, 1, 2]);
    if (v === 0) return e.replace(/^./, (c) => c.toUpperCase()).replace(/\.(\w)/, (m, c) => "." + c.toUpperCase());
    if (v === 1) return e.toUpperCase();
    return ` ${e}  `;
  }
  return e;
}
function writeName(first, last) {
  const base = `${first} ${last}`;
  if (chance(0.3)) {
    defects.name_written_differently++;
    const v = pick([0, 1, 2]);
    if (v === 0) return base.toUpperCase();
    if (v === 1) return strip(base);
    return `${first}  ${last} `;
  }
  return base;
}
function writePhone(p) {
  if (chance(0.45)) {
    defects.phone_written_differently++;
    const v = pick([0, 1, 2, 3]);
    if (v === 0) return `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}`;
    if (v === 1) return `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`;
    if (v === 2) return `+34 ${p}`;
    return `0034${p}`;
  }
  return p;
}

// ---------- people ----------
function makePerson(id, overrides = {}) {
  const first = pick(FIRST), last = pick(LAST);
  const type = pick(TYPES);
  return {
    id, first, last,
    email: newEmail(first, last),
    phone: newPhone(),
    city: pick(CITIES),
    type,
    month: pick(TRIPS[type].months),
    travellers: pick([1, 2, 2, 2, 3, 4, 4, 5]),
    lead: int(15, 180),
    ...overrides,
  };
}

const people = [];
for (let i = 1; i <= 330; i++) people.push(makePerson(i));

// channel pattern per person
const patterns = [
  ["web"], ["web"], ["web"], ["web"], ["web"], ["web"],
  ["office"], ["office"], ["office"], ["office"],
  ["news"], ["news"], ["news"], ["news"],
  ["web", "news"], ["web", "news"], ["web", "news"],
  ["web", "office"], ["web", "office"],
  ["office", "news"],
  ["web", "office", "news"], ["web", "office", "news"],
];
for (const p of people) p.channels = pick(patterns);

// ---------- bookings ----------
function makeTrip(p, year, typeOverride) {
  const type = typeOverride || (chance(0.75) ? p.type : pick(TYPES));
  const t = TRIPS[type];
  const month = type === p.type && chance(0.8) ? p.month : pick(t.months);
  const departure = new Date(Date.UTC(year, month - 1, int(1, 28)));
  const lead = Math.max(3, p.lead + int(-20, 20));
  const booked = addDays(departure, -lead);
  const nights = int(t.nights[0], t.nights[1]);
  const travellers = Math.max(1, p.travellers + (chance(0.2) ? int(-1, 1) : 0));
  const amount = Math.round(travellers * nights * int(t.ppn[0], t.ppn[1]) / 5) * 5;
  return { type, destination: pick(t.dest), departure, booked, nights, travellers, amount };
}

// decide how many trips each buyer has and in which years
for (const p of people) {
  p.trips = [];
  const buys = p.channels.includes("web") || p.channels.includes("office");
  if (!buys) continue;
  const profile = pick(["one", "one", "repeat", "repeat", "loyal", "lapsed"]);
  let years;
  if (profile === "one") years = [pick([2025, 2026, 2026])];
  else if (profile === "repeat") years = [2024, 2025, 2026].filter(() => chance(0.7));
  else if (profile === "loyal") years = [2022, 2023, 2024, 2025, 2026].filter(() => chance(0.8));
  else years = [pick([2022, 2023]), ...(chance(0.5) ? [2024] : [])].slice(0, 2); // lapsed: nothing after mid-2025
  if (years.length === 0) years = [2026];
  for (const y of years) {
    const trip = makeTrip(p, y);
    if (trip.booked > TODAY) continue; // cannot have booked in the future
    if (profile === "lapsed" && trip.departure > new Date("2025-03-01")) continue;
    p.trips.push(trip);
  }
  // a few loyal customers have already booked next summer
  if (profile === "loyal" && chance(0.35)) {
    const next = makeTrip(p, 2027, p.type);
    next.booked = addDays(TODAY, -int(5, 60));
    if (next.departure > TODAY) p.trips.push(next);
  }
}

// people whose FIRST trip ended recently, so the post-trip trigger has an audience
const freshFirstTrippers = people.filter((p) => p.trips.length === 0 && (p.channels.includes("web") || p.channels.includes("office"))).slice(0, 0);
let fresh = 0;
for (const p of people) {
  if (fresh >= 30) break;
  if (p.trips.length === 1 && (p.channels.includes("web") || p.channels.includes("office"))) {
    // move their only trip so it returns between 40 days ago and 45 days from now
    const ret = addDays(TODAY, int(-40, 45));
    const t = p.trips[0];
    t.departure = addDays(ret, -t.nights);
    t.booked = addDays(t.departure, -Math.min(p.lead, 60));
    if (t.booked > TODAY) t.booked = addDays(TODAY, -int(1, 10));
    fresh++;
  }
}
void freshFirstTrippers;

// ---------- special identity cases ----------
// each special case uses different people, so every defect can be traced on its own
const free = (p) => !p.special;
const buyers = () => people.filter((p) => free(p) && p.channels.includes("web") && p.trips.length >= 2);

// 12 people who used a second email for one web booking (same phone): true duplicates for pass 3
const secondEmail = buyers().slice(0, 12);
for (const p of secondEmail) { p.special = "second_email"; p.altEmail = newEmail(p.first, p.last + "work"); defects.second_email_same_phone_persons++; }

// 5 families: a second, different person who shares the parent's phone and surname (false friends for pass 3)
const families = [];
for (const parent of people.filter((p) => free(p) && p.channels.includes("web") && p.trips.length >= 1).slice(0, 5)) {
  parent.special = "family_parent";
  const kid = makePerson(people.length + 1, { last: parent.last, city: parent.city, phone: parent.phone, type: pick(TYPES) });
  kid.email = newEmail(kid.first, kid.last);
  kid.channels = ["web"];
  kid.trips = [makeTrip(kid, 2026)].filter((t) => t.booked <= TODAY);
  if (kid.trips.length === 0) kid.trips = [makeTrip(kid, 2025)];
  kid.familyOf = parent.id;
  kid.special = "family_child";
  people.push(kid);
  families.push([parent.id, kid.id]);
  defects.family_shared_phone_pairs++;
}

// 10 people who book in the office with a different (new) phone than the one they gave online: only name+city in common -> pass 4
const changedPhone = people.filter((p) => free(p) && p.channels.includes("web") && p.channels.includes("office") && p.trips.length >= 2).slice(0, 10);
for (const p of changedPhone) { p.special = "changed_phone"; p.officePhone = newPhone(); defects.changed_phone_in_office_persons++; }

// 4 pairs of homonyms: different people, same name, same city (one online, one office-only) -> pass 4 must NOT merge them
const homonyms = [];
for (const a of people.filter((p) => free(p) && p.channels.length === 1 && p.channels[0] === "web" && p.trips.length >= 1).slice(0, 4)) {
  a.special = "homonym_a";
  const b = makePerson(people.length + 1, { first: a.first, last: a.last, city: a.city });
  b.special = "homonym_b";
  b.channels = ["office"];
  b.trips = [makeTrip(b, 2025)];
  people.push(b);
  homonyms.push([a.id, b.id]);
  defects.homonym_pairs_same_city++;
}

// ---------- rows ----------
const web = [], office = [], news = [];
let wId = 1, oId = 1, nId = 1;

for (const p of people) {
  const webTrips = [], officeTrips = [];
  for (const t of p.trips) {
    if (p.channels.includes("web") && p.channels.includes("office")) (chance(0.5) ? webTrips : officeTrips).push(t);
    else if (p.channels.includes("web")) webTrips.push(t);
    else if (p.channels.includes("office")) officeTrips.push(t);
  }
  if (p.channels.includes("web") && p.channels.includes("office")) {
    if (webTrips.length === 0 && officeTrips.length) webTrips.push(officeTrips.pop());
    if (officeTrips.length === 0 && webTrips.length > 1) officeTrips.push(webTrips.pop());
  }

  webTrips.forEach((t, i) => {
    let email = p.altEmail && i === webTrips.length - 1 ? p.altEmail : p.email;
    let emailOut = writeEmail(email);
    if (defects.empty_email_in_web_booking < 25 && !p.altEmail && !p.familyOf && webTrips.length > 1 && i > 0 && chance(0.5)) {
      emailOut = ""; defects.empty_email_in_web_booking++;
    }
    web.push({
      _pid: p.id,
      booking_id: `W-${String(wId++).padStart(4, "0")}`,
      full_name: writeName(p.first, p.last),
      email: emailOut,
      phone: writePhone(p.phone),
      city: p.city,
      destination: t.destination,
      trip_type: t.type,
      departure_date: iso(t.departure),
      nights: t.nights,
      travellers: t.travellers,
      amount_eur: t.amount,
      booked_at: iso(t.booked),
      marketing_opt_in: p.optIn ?? (p.optIn = chance(0.62)) ? "yes" : "no",
    });
  });

  officeTrips.forEach((t) => {
    const phone = p.officePhone || p.phone;
    let name = writeName(p.first, p.last);
    let mobile = writePhone(phone);
    if (defects.phone_typed_into_name_field < 8 && !p.officePhone && chance(0.08)) {
      name = phone; mobile = ""; defects.phone_typed_into_name_field++;
    }
    office.push({
      _pid: p.id,
      file_no: `O-${String(oId++).padStart(4, "0")}`,
      client_name: name,
      mobile,
      city: p.city,
      destination: t.destination,
      trip_type: t.type,
      departure_date: dmy(t.departure),
      nights: t.nights,
      travellers: t.travellers,
      amount_eur: t.amount,
      booked_on: dmy(t.booked),
    });
  });

  if (p.channels.includes("news")) {
    const first = p.trips.length ? p.trips.map((t) => t.booked).sort((a, b) => a - b)[0] : null;
    const signed = first ? addDays(first, -int(10, 400)) : addDays(TODAY, -int(5, 900));
    let email = writeEmail(p.email);
    if (defects.invalid_newsletter_emails < 5 && p.trips.length === 0 && chance(0.06)) {
      email = pick([p.email.replace(/\.[a-z]+$/, ""), p.email.replace("@", ""), p.email.replace(/^[^@]+/, "")]);
      defects.invalid_newsletter_emails++;
    }
    news.push({
      _pid: p.id,
      signup_id: `N-${String(nId++).padStart(4, "0")}`,
      email,
      first_name: chance(0.85) ? p.first : "",
      origin: pick(["web", "web", "FITUR 2025", "Feria Valencia 2024", "Instagram", "Feria Valencia 2025"]),
      interest: chance(0.7) ? p.type : pick(TYPES),
      signed_up_on: iso(signed < new Date("2022-01-01") ? new Date("2022-01-15") : signed),
      status: chance(0.9) ? "subscribed" : "unsubscribed",
    });
  }
}

// 15 exact duplicate rows in the web file (the booking form submitted twice)
for (let i = 0; i < 15; i++) {
  const r = web[int(0, web.length - 1)];
  web.splice(int(0, web.length), 0, { ...r });
  defects.exact_duplicate_rows++;
}

// shuffle a bit so files are not ordered by person
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
shuffle(web); shuffle(office); shuffle(news);

// ---------- write ----------
function toCsv(rows) {
  const cols = Object.keys(rows[0]).filter((c) => !c.startsWith("_"));
  const esc = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
}
mkdirSync("data", { recursive: true });
writeFileSync("data/web_bookings.csv", toCsv(web));
writeFileSync("data/office_bookings.csv", toCsv(office));
writeFileSync("data/newsletter.csv", toCsv(news));
// Answer key: which invented person is behind each source row. Used only to check the resolution, never loaded into the CRM.
const key = [
  ...web.map((r) => ({ source_name: "web_bookings", source_ref: r.booking_id, person_id: r._pid })),
  ...office.map((r) => ({ source_name: "office_bookings", source_ref: r.file_no, person_id: r._pid })),
  ...news.map((r) => ({ source_name: "newsletter", source_ref: r.signup_id, person_id: r._pid })),
];
writeFileSync("data/answer_key.csv", toCsv(key));

const peopleInSources = people.filter((p) => p.channels.includes("news") || p.trips.length > 0);
const truth = {
  generated_for: "Rumbo Norte CRM (synthetic data, all people invented)",
  reference_date: iso(TODAY),
  rows: { web_bookings: web.length, office_bookings: office.length, newsletter: news.length, total: web.length + office.length + news.length },
  real_people_behind_the_rows: peopleInSources.length,
  people_in_more_than_one_source: peopleInSources.filter((p) => p.channels.length > 1).length,
  defects,
  notes: {
    dates: "web and newsletter use yyyy-mm-dd; the office file uses dd/mm/yyyy",
    second_email_same_phone_persons: "true duplicates: one person, two emails, one phone. Expected in pass 3.",
    family_shared_phone_pairs: "NOT duplicates: two family members sharing one phone with different emails. Pass 3 will merge them, which is why pass 3 is flagged.",
    changed_phone_in_office_persons: "true duplicates that only share name + city. Expected in the pass 4 review queue.",
    homonym_pairs_same_city: "NOT duplicates: different people, same name and city. Also land in pass 4, which is why pass 4 never merges.",
    phone_typed_into_name_field: "office rows with the phone in the name field and an empty mobile: no usable identifier, they cannot be matched.",
    invalid_newsletter_emails: "malformed emails; normalisation returns null instead of guessing.",
  },
  family_pairs_person_ids: families,
  homonym_pairs_person_ids: homonyms,
};
writeFileSync("data/injected_defects.json", JSON.stringify(truth, null, 2) + "\n");
console.log(JSON.stringify({ rows: truth.rows, people: truth.real_people_behind_the_rows, multi: truth.people_in_more_than_one_source, defects }, null, 2));

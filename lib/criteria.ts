// The shape of a segment definition. Saved as JSON in segment.criteria.
// Consent is deliberately NOT a field: the database always applies it.
export type Criteria = {
  lifecycle_stages?: string[];
  usual_months?: number[];
  fav_trip_type?: string;
  min_bookings?: number;
  min_spent?: number;
  signed_up_more_than_days?: number;
  first_source?: string;
  exclude_upcoming_trip?: boolean;
};

const STAGES = ["prospect", "first_trip", "repeat", "lapsed"];
const TYPES = ["playa", "ciudad", "aventura", "circuito", "nieve", "crucero"];
const SOURCES = ["web_bookings", "office_bookings", "newsletter"];

// Keep only known keys with valid values, so nothing odd reaches the database.
export function cleanCriteria(input: unknown): Criteria {
  const i = (input ?? {}) as Record<string, unknown>;
  const out: Criteria = {};
  const num = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : undefined);
  if (Array.isArray(i.lifecycle_stages)) {
    const s = i.lifecycle_stages.filter((x): x is string => typeof x === "string" && STAGES.includes(x));
    if (s.length) out.lifecycle_stages = s;
  }
  if (Array.isArray(i.usual_months)) {
    const m = i.usual_months.map(Number).filter((x) => Number.isInteger(x) && x >= 1 && x <= 12);
    if (m.length) out.usual_months = m;
  }
  if (typeof i.fav_trip_type === "string" && TYPES.includes(i.fav_trip_type)) out.fav_trip_type = i.fav_trip_type;
  if (typeof i.first_source === "string" && SOURCES.includes(i.first_source)) out.first_source = i.first_source;
  const mb = num(i.min_bookings); if (mb !== undefined) out.min_bookings = mb;
  const ms = num(i.min_spent); if (ms !== undefined) out.min_spent = ms;
  const sd = num(i.signed_up_more_than_days); if (sd !== undefined) out.signed_up_more_than_days = sd;
  if (i.exclude_upcoming_trip === true) out.exclude_upcoming_trip = true;
  return out;
}

export const TRIP_TYPES = TYPES;
export const STAGE_KEYS = STAGES;
export const SOURCE_KEYS = SOURCES;

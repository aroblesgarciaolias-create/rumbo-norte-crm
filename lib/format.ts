export const STAGE_LABEL: Record<string, string> = {
  prospect: "Prospect",
  first_trip: "First trip",
  repeat: "Repeat",
  lapsed: "Lapsed",
};

export const STAGE_HELP: Record<string, string> = {
  prospect: "No booking yet (newsletter or travel fair only)",
  first_trip: "One booking in the last 18 months",
  repeat: "Two or more bookings, the last one within 18 months",
  lapsed: "Has booked, but not in the last 18 months",
};

export const METHOD_LABEL: Record<string, string> = {
  new: "Created this person",
  email: "Pass 1 · same email",
  phone: "Pass 2 · same phone, no email",
  phone_multi_email: "Pass 3 · same phone, different email (flagged)",
};

export const SOURCE_LABEL: Record<string, string> = {
  web_bookings: "Web bookings",
  office_bookings: "Office bookings",
  newsletter: "Newsletter",
};

export const MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function eur(n: number | string | null | undefined) {
  if (n === null || n === undefined || n === "") return "–";
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(n));
}

export function day(d: string | null | undefined) {
  if (!d) return "–";
  const [y, m, dd] = d.slice(0, 10).split("-");
  return `${dd} ${MONTHS[Number(m)]} ${y}`;
}

export function pct(value: number, total: number) {
  if (!total) return "–";
  return `${((value / total) * 100).toFixed(1)}%`;
}

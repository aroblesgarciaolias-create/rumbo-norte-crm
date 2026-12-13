import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { METHOD_LABEL, MONTHS, SOURCE_LABEL, day, eur } from "@/lib/format";
import { Card, ConsentBadge, ErrorBox, StageBadge } from "../../ui";

export const dynamic = "force-dynamic";

type Raw = Record<string, string | null>;

export default async function ContactDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const supabase = db();

  const { data: c, error } = await supabase.from("contact_profile").select("*").eq("contact_id", id).maybeSingle();
  if (error) return <ErrorBox message={error.message} />;
  if (!c) notFound();

  const [{ data: interactions }, { data: links }, { data: reviews }] = await Promise.all([
    supabase.from("interaction").select("*").eq("contact_id", id).order("occurred_at", { ascending: false }),
    supabase.from("contact_source_link").select("*").eq("contact_id", id).order("source_name").order("source_row_id"),
    supabase.from("review_queue").select("*").or(`new_contact_id.eq.${id},candidate_contact_id.eq.${id}`).eq("status", "pending"),
  ]);

  // the raw rows, exactly as they arrived
  const raw: Record<string, Raw> = {};
  const bySource: Record<string, number[]> = {};
  for (const l of links ?? []) (bySource[l.source_name] ??= []).push(l.source_row_id);
  const tables: Record<string, string> = { web_bookings: "source_web_bookings", office_bookings: "source_office_bookings", newsletter: "source_newsletter" };
  await Promise.all(
    Object.entries(bySource).map(async ([src, ids]) => {
      const { data } = await supabase.from(tables[src]).select("*").in("row_id", ids);
      for (const r of data ?? []) raw[`${src}:${r.row_id}`] = r;
    }),
  );
  const rawIdentity = (src: string, r?: Raw) => {
    if (!r) return "–";
    if (src === "web_bookings") return [r.full_name, r.email, r.phone].filter(Boolean).join(" · ");
    if (src === "office_bookings") return [r.client_name, r.mobile].filter(Boolean).join(" · ");
    return [r.first_name, r.email].filter(Boolean).join(" · ");
  };

  if (c.merged_into) {
    return (
      <Card>
        <p>Contact {c.contact_id} was merged into <Link className="underline" href={`/contacts/${c.merged_into}`}>contact {c.merged_into}</Link>. The old number is kept so that anything pointing at it still resolves.</p>
      </Card>
    );
  }

  const facts: [string, React.ReactNode][] = [
    ["Email", c.email_norm ?? "–"],
    ["Phone", c.phone_norm ?? "–"],
    ["City", c.city ?? "–"],
    ["Consent", <ConsentBadge key="c" ok={c.consent_email} hasEmail={!!c.email_norm} />],
    ["Consent source", c.consent_source ? `${c.consent_source}, ${day(c.consent_date)}` : "–"],
    ["First seen in", c.first_source ? SOURCE_LABEL[c.first_source] : "–"],
  ];
  const derived: [string, React.ReactNode][] = [
    ["Bookings", c.bookings_count],
    ["Total spent", eur(c.total_spent_eur)],
    ["Last booking", day(c.last_booking_at)],
    ["Favourite trip type", c.fav_trip_type ?? "–"],
    ["Usual travel month", c.usual_travel_month ? MONTHS[c.usual_travel_month] : "–"],
    ["Books on average", c.avg_lead_days != null ? `${c.avg_lead_days} days before departure` : "–"],
    ["Usually travels with", c.avg_travellers != null ? `${c.avg_travellers} people` : "–"],
    ["Next departure", day(c.next_departure)],
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{c.display_name ?? "Unnamed contact"}</h1>
        <span className="rounded bg-neutral-100 px-2 py-0.5 font-mono text-xs">ID {c.contact_id}</span>
        <StageBadge stage={c.lifecycle_stage} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Contact</h2>
          <dl className="grid grid-cols-[150px_1fr] gap-y-2 text-sm">
            {facts.map(([k, v]) => (<Fragment key={k}><dt className="text-neutral-500">{k}</dt><dd>{v}</dd></Fragment>))}
          </dl>
        </Card>
        <Card>
          <h2 className="mb-1 font-semibold">Calculated from the data</h2>
          <p className="mb-3 text-xs text-neutral-500">Nobody types these in: they are computed from the bookings below.</p>
          <dl className="grid grid-cols-[170px_1fr] gap-y-2 text-sm">
            {derived.map(([k, v]) => (<Fragment key={k}><dt className="text-neutral-500">{k}</dt><dd>{v}</dd></Fragment>))}
          </dl>
        </Card>
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Timeline</h2>
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">What</th><th className="px-3 py-2">Channel</th><th className="px-3 py-2">Trip</th><th className="px-3 py-2">Departure</th><th className="px-3 py-2 text-right">Travellers</th><th className="px-3 py-2 text-right">Amount</th></tr>
          </thead>
          <tbody>
            {(interactions ?? []).map((i) => (
              <tr key={i.interaction_id} className="border-t border-neutral-100">
                <td className="px-3 py-2 whitespace-nowrap">{day(i.occurred_at)}</td>
                <td className="px-3 py-2">{i.type === "booking" ? "Booking" : "Newsletter signup"} <span className="text-xs text-neutral-400">{i.source_ref}</span></td>
                <td className="px-3 py-2">{i.channel}</td>
                <td className="px-3 py-2">{i.type === "booking" ? `${i.destination} (${i.trip_type}, ${i.nights} nights)` : `interested in ${i.trip_type ?? "–"}`}</td>
                <td className="px-3 py-2 whitespace-nowrap">{day(i.departure_date)}</td>
                <td className="px-3 py-2 text-right">{i.travellers ?? "–"}</td>
                <td className="px-3 py-2 text-right">{eur(i.amount_eur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 mb-1 text-lg font-semibold">Sources resolved into this contact</h2>
      <p className="mb-3 text-sm text-neutral-600">Each source row exactly as it arrived, and the rule that decided it belongs to this person. This is what lets us answer “why is this one person?” and undo a wrong merge.</p>
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr><th className="px-3 py-2">Source</th><th className="px-3 py-2">Row</th><th className="px-3 py-2">As it arrived</th><th className="px-3 py-2">Rule</th><th className="px-3 py-2 text-right">Score</th></tr>
          </thead>
          <tbody>
            {(links ?? []).map((l) => (
              <tr key={l.link_id} className={`border-t border-neutral-100 ${l.flagged ? "bg-amber-50" : ""}`}>
                <td className="px-3 py-2">{SOURCE_LABEL[l.source_name]}</td>
                <td className="px-3 py-2 font-mono text-xs">{l.source_ref}</td>
                <td className="px-3 py-2 font-mono text-xs whitespace-pre">{rawIdentity(l.source_name, raw[`${l.source_name}:${l.source_row_id}`])}</td>
                <td className="px-3 py-2">{METHOD_LABEL[l.match_method] ?? l.match_method}{l.merged_from ? <span className="text-xs text-neutral-500"> · was contact {l.merged_from}</span> : null}</td>
                <td className="px-3 py-2 text-right">{Number(l.match_score).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(reviews ?? []).length > 0 && (
        <Card className="mt-6 border-amber-300 bg-amber-50">
          <h2 className="mb-2 font-semibold">Possible duplicate, not merged</h2>
          <p className="mb-2 text-sm">Same name and city as another contact, but no email or phone in common. We never merge on a name alone: it waits for a person to check.</p>
          <ul className="list-inside list-disc text-sm">
            {reviews!.map((r) => {
              const other = String(r.new_contact_id) === id ? r.candidate_contact_id : r.new_contact_id;
              return <li key={r.review_id}>Compare with <Link className="underline" href={`/contacts/${other}`}>contact {other}</Link></li>;
            })}
          </ul>
        </Card>
      )}
    </>
  );
}

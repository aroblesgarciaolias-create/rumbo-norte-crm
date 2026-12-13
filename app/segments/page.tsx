import Link from "next/link";
import { db } from "@/lib/supabase";
import { cleanCriteria } from "@/lib/criteria";
import { day } from "@/lib/format";
import { Card, ErrorBox, PageTitle } from "../ui";
import SegmentBuilder from "./SegmentBuilder";

export const dynamic = "force-dynamic";

export default async function Segments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = db();
  const { data: segments, error } = await supabase.from("segment").select("*").order("segment_id");
  if (error) return <ErrorBox message={error.message} />;

  const counts = await Promise.all((segments ?? []).map((s) => supabase.rpc("segment_count", { criteria: s.criteria })));
  const open = (segments ?? []).find((s) => String(s.segment_id) === sp.id);
  const { data: trigger } = await supabase.from("trigger_post_first_trip").select("*").order("entered_on", { ascending: false });
  const send = (trigger ?? []).filter((t) => t.test_group === "send").length;
  const control = (trigger ?? []).filter((t) => t.test_group === "control").length;

  return (
    <>
      <PageTitle
        title="Segments"
        intro="A segment is a rule that returns a live list, not a frozen file. Saving it stores the definition; every time it is opened the rule runs again, so the count changes as customers book, sign up or unsubscribe."
      />

      <h2 className="mb-3 text-lg font-semibold">Saved segments</h2>
      <div className="mb-10 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">What it is for</th><th className="px-3 py-2">Rule (saved as JSON)</th><th className="px-3 py-2 text-right">Live count</th><th className="px-3 py-2"></th></tr>
          </thead>
          <tbody>
            {(segments ?? []).map((s, i) => (
              <tr key={s.segment_id} className={`border-t border-neutral-100 ${open?.segment_id === s.segment_id ? "bg-sky-50" : ""}`}>
                <td className="px-3 py-2 font-medium">{s.name}</td>
                <td className="px-3 py-2 text-neutral-600">{s.description ?? "–"}</td>
                <td className="px-3 py-2 font-mono text-xs">{JSON.stringify(s.criteria)}</td>
                <td className="px-3 py-2 text-right text-lg font-semibold">{counts[i].data ?? "?"}</td>
                <td className="px-3 py-2"><Link className="underline" href={`/segments?id=${s.segment_id}#builder`}>Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="builder" className="mb-3 text-lg font-semibold">{open ? `Editing: ${open.name}` : "Build a segment"}</h2>
      <SegmentBuilder key={open?.segment_id ?? "new"} initial={open ? cleanCriteria(open.criteria) : {}} initialName={open ? `${open.name} (copy)` : ""} />

      <h2 className="mt-12 mb-3 text-lg font-semibold">Journey trigger · after the first trip</h2>
      <div className="grid gap-4 md:grid-cols-[1fr_300px]">
        <Card className="text-sm">
          <dl className="grid grid-cols-[130px_1fr] gap-y-2">
            <dt className="text-neutral-500">Event</dt><dd>A customer&apos;s first trip ended 7 days ago (checked every day).</dd>
            <dt className="text-neutral-500">Who enters</dt><dd>Customers with exactly one booking, a usable email and email consent.</dd>
            <dt className="text-neutral-500">Who is excluded</dt><dd>Anyone who has already booked a second trip; anyone without consent.</dd>
            <dt className="text-neutral-500">Message</dt><dd>Ask for a review of the trip and suggest a second one of the same type.</dd>
            <dt className="text-neutral-500">Control group</dt><dd>1 in 10 (contact ID ending in 0) receives nothing.</dd>
            <dt className="text-neutral-500">How we know it worked</dt><dd>After 6 months, compare the share of people who booked a second trip in the “send” group with the control group.</dd>
          </dl>
        </Card>
        <Card>
          <div className="text-sm text-neutral-500">Entered in the last 30 days</div>
          <div className="mt-1 text-4xl font-semibold">{(trigger ?? []).length}</div>
          <div className="mt-2 text-sm">{send} to send · {control} control</div>
        </Card>
      </div>
      {(trigger ?? []).length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
              <tr><th className="px-3 py-2">Contact</th><th className="px-3 py-2">Trip</th><th className="px-3 py-2">Came back</th><th className="px-3 py-2">Entered</th><th className="px-3 py-2">Group</th></tr>
            </thead>
            <tbody>
              {trigger!.map((t) => (
                <tr key={t.contact_id} className="border-t border-neutral-100">
                  <td className="px-3 py-2"><Link className="underline" href={`/contacts/${t.contact_id}`}>{t.display_name ?? t.contact_id}</Link></td>
                  <td className="px-3 py-2">{t.destination} ({t.trip_type})</td>
                  <td className="px-3 py-2">{day(t.return_date)}</td>
                  <td className="px-3 py-2">{day(t.entered_on)}</td>
                  <td className="px-3 py-2">{t.test_group === "control" ? "Control (no email)" : "Send"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

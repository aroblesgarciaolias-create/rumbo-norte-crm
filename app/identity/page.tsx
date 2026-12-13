import Link from "next/link";
import { db } from "@/lib/supabase";
import { Card, ErrorBox, PageTitle } from "../ui";
import RerunButton from "./RerunButton";

export const dynamic = "force-dynamic";

const PASSES = [
  ["1", "Same normalised email", "High", "Merge automatically"],
  ["2", "No email, same normalised phone", "High", "Merge automatically"],
  ["3", "Same phone, different emails", "Medium", "Merge and flag for a human: families often share one phone"],
  ["4", "Same normalised name and city, nothing else in common", "Low", "Do NOT merge. Send to the review queue"],
  ["5", "Nothing matched", "–", "Becomes its own contact, and we count it"],
];

export default async function Identity() {
  const supabase = db();
  const [{ data: s, error }, { data: queue }, { data: runs }] = await Promise.all([
    supabase.from("resolution_summary").select("*").single(),
    supabase.from("review_queue").select("*").eq("status", "pending").order("review_id"),
    supabase.from("resolution_run").select("*").order("run_id", { ascending: false }).limit(5),
  ]);
  if (error) return <ErrorBox message={error.message} />;

  const ids = [...new Set((queue ?? []).flatMap((q) => [q.new_contact_id, q.candidate_contact_id]))];
  const { data: people } = ids.length ? await supabase.from("contact").select("contact_id, display_name, city, email_norm, phone_norm").in("contact_id", ids) : { data: [] };
  const who = Object.fromEntries((people ?? []).map((p) => [p.contact_id, p]));

  return (
    <>
      <PageTitle
        title="Identity rule"
        intro="How the CRM decides that two rows from different sources are the same person. Values are first normalised on a copy (email trimmed and lower case; phone without spaces and with +34; name lower case without accents; both date formats parsed). The source tables are never changed, and a value that cannot be read becomes empty instead of being guessed."
      />

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr><th className="px-3 py-2">Pass</th><th className="px-3 py-2">Rule</th><th className="px-3 py-2">Confidence</th><th className="px-3 py-2">What happens</th></tr>
          </thead>
          <tbody>
            {PASSES.map(([n, rule, conf, action]) => (
              <tr key={n} className="border-t border-neutral-100">
                <td className="px-3 py-2 font-semibold">{n}</td><td className="px-3 py-2">{rule}</td><td className="px-3 py-2">{conf}</td><td className="px-3 py-2">{action}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-neutral-600">Passes run in order, strongest first. A row resolved by an earlier pass is never looked at again. Every decision is written in the link table with its rule and score, so it can be explained and undone.</p>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Result</h2>
      <Card>
        <p className="text-base">
          Of <strong>{s.source_rows}</strong> source rows, <strong>{s.rows_matched_email}</strong> joined an existing person by email,{" "}
          <strong>{s.rows_matched_phone}</strong> by phone, <strong>{s.rows_flagged}</strong> were moved by a flagged phone merge
          ({s.contacts_merged_flagged} contacts merged), and <strong>{s.rows_created_person}</strong> created a person.{" "}
          <strong>{s.rows_in_review}</strong> of those wait in the review queue. Result: <strong>{s.active_contacts}</strong> customers.
        </p>
      </Card>

      <div className="mt-4"><RerunButton /></div>
      {(runs ?? []).length > 0 && (
        <div className="mt-3 text-xs text-neutral-500">
          Recent runs: {runs!.map((r) => `${new Date(r.ran_at).toISOString().slice(0, 16).replace("T", " ")} → ${r.result.this_run.pass5_new_contacts} new`).join(" · ")}
        </div>
      )}

      <h2 className="mt-8 mb-1 text-lg font-semibold">Review queue (pass 4)</h2>
      <p className="mb-3 text-sm text-neutral-600">Same name and same city, but no email or phone in common. Some are the same person with a new phone; some are two different people with a common name. Merging them automatically would mix two travellers&apos; histories, so a person decides.</p>
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr><th className="px-3 py-2">New contact</th><th className="px-3 py-2">Might be</th><th className="px-3 py-2">City</th><th className="px-3 py-2">What differs</th></tr>
          </thead>
          <tbody>
            {(queue ?? []).map((q) => {
              const a = who[q.new_contact_id], b = who[q.candidate_contact_id];
              return (
                <tr key={q.review_id} className="border-t border-neutral-100">
                  <td className="px-3 py-2"><Link className="underline" href={`/contacts/${q.new_contact_id}`}>{a?.display_name} ({q.new_contact_id})</Link></td>
                  <td className="px-3 py-2"><Link className="underline" href={`/contacts/${q.candidate_contact_id}`}>{b?.display_name} ({q.candidate_contact_id})</Link></td>
                  <td className="px-3 py-2">{a?.city}</td>
                  <td className="px-3 py-2 text-xs text-neutral-600">phone {a?.phone_norm ?? "none"} vs {b?.phone_norm ?? "none"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

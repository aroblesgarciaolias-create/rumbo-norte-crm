import { db } from "@/lib/supabase";
import { pct } from "@/lib/format";
import { ErrorBox, PageTitle } from "../ui";

export const dynamic = "force-dynamic";

// The SQL behind each number (the same logic as the data_quality view in supabase/schema.sql).
const SQL: Record<number, string> = {
  1: "select count(*) from contact where merged_into is null and email_norm is not null",
  2: "select count(*) from contact where merged_into is null and email_norm is not null and consent_email",
  3: "select (select count(*) from staged_row) - (select count(*) from contact where merged_into is null)",
  4: "select count(distinct (source_name, source_row_id)) from review_queue where status = 'pending'",
  5: "select count(*) from contact_profile where merged_into is null and (last_interaction_at is null or last_interaction_at < current_date - interval '24 months')",
  6: "select count(*) from contact where merged_into is null and email_norm is null and phone_norm is null",
};

const WHY: Record<number, string> = {
  1: "Caps every email audience we will ever build.",
  2: "Caps it again, and legally this is the real ceiling.",
  3: "What the CRM bought us on day one: rows that turned out to be someone we already had.",
  4: "What we still cannot resolve automatically, stated honestly.",
  5: "Our stale base: people we have not heard from in two years.",
  6: "People we store but cannot contact at all.",
};

export default async function Quality() {
  const { data, error } = await db().from("data_quality").select("*").order("ord");
  if (error) return <ErrorBox message={error.message} />;
  return (
    <>
      <PageTitle title="Data quality" intro="Six numbers computed live from the data, each with its denominator. A figure without its denominator is decoration." />
      <div className="grid gap-4 md:grid-cols-2">
        {(data ?? []).map((m) => (
          <div key={m.ord} className="rounded-lg border border-neutral-200 bg-white p-5">
            <div className="text-sm text-neutral-500">{m.metric}</div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-3xl font-semibold">{pct(Number(m.value), Number(m.denominator))}</span>
              <span className="text-sm text-neutral-600">{m.value} of {m.denominator} {m.of_what}</span>
            </div>
            <p className="mt-2 text-sm">{WHY[m.ord]}</p>
            <details className="mt-2 text-xs text-neutral-500">
              <summary className="cursor-pointer">SQL</summary>
              <code className="mt-1 block whitespace-pre-wrap rounded bg-neutral-50 p-2 font-mono">{SQL[m.ord]}</code>
            </details>
          </div>
        ))}
      </div>
    </>
  );
}

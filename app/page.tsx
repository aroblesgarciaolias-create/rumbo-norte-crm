import Link from "next/link";
import { db } from "@/lib/supabase";
import { STAGE_HELP } from "@/lib/format";
import { Card, ErrorBox, PageTitle, StageBadge } from "./ui";

export const dynamic = "force-dynamic";

export default async function Overview() {
  const supabase = db();
  const [{ data: summary, error }, { data: stages }] = await Promise.all([
    supabase.from("resolution_summary").select("*").single(),
    supabase.from("contact_profile").select("lifecycle_stage").is("merged_into", null),
  ]);
  if (error) return <ErrorBox message={error.message} />;

  const counts: Record<string, number> = {};
  for (const s of stages ?? []) counts[s.lifecycle_stage] = (counts[s.lifecycle_stage] ?? 0) + 1;

  return (
    <>
      <PageTitle
        title="One customer, one record"
        intro={
          <>
            Rumbo Norte is a small travel agency with one office and a website. Customers book online, in the office or by
            phone, and many first meet us through the newsletter or a travel fair. Each channel kept its own list, so the same
            traveller appeared up to three times. This CRM joins them under one identifier, so we can see each traveller&apos;s
            full history, know whom we may email, and contact them at the right moment.
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="text-sm text-neutral-500">Rows arriving from 3 sources</div>
          <div className="mt-1 text-3xl font-semibold">{summary.source_rows}</div>
        </Card>
        <Card>
          <div className="text-sm text-neutral-500">Real customers after identity resolution</div>
          <div className="mt-1 text-3xl font-semibold">{summary.active_contacts}</div>
        </Card>
        <Card>
          <div className="text-sm text-neutral-500">Rows waiting for a human to review</div>
          <div className="mt-1 text-3xl font-semibold">{summary.rows_in_review}</div>
        </Card>
      </div>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Lifecycle</h2>
      <p className="mb-4 max-w-3xl text-sm text-neutral-600">
        Calculated from the bookings, never typed in. 18 months, not 12, because many people travel once a year: with 12 we
        would call someone lost who simply has not booked this summer yet.
      </p>
      <div className="grid gap-4 sm:grid-cols-4">
        {["prospect", "first_trip", "repeat", "lapsed"].map((s) => (
          <Card key={s}>
            <StageBadge stage={s} />
            <div className="mt-2 text-2xl font-semibold">{counts[s] ?? 0}</div>
            <div className="mt-1 text-xs text-neutral-500">{STAGE_HELP[s]}</div>
          </Card>
        ))}
      </div>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Where to go</h2>
      <ul className="list-inside list-disc space-y-1 text-sm">
        <li><Link className="underline" href="/contacts">Contacts</Link>: search any traveller and open their single record.</li>
        <li><Link className="underline" href="/segments">Segments</Link>: audiences saved as rules, with a live count and CSV export.</li>
        <li><Link className="underline" href="/identity">Identity rule</Link>: how we decide two rows are one person, with the counts per pass.</li>
        <li><Link className="underline" href="/quality">Data quality</Link>: six numbers that say how usable this base really is.</li>
      </ul>
    </>
  );
}

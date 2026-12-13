import Link from "next/link";
import { db } from "@/lib/supabase";
import { STAGE_LABEL } from "@/lib/format";
import { ConsentBadge, ErrorBox, PageTitle, StageBadge } from "../ui";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 25;

export default async function Contacts({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").replace(/[,()%*]/g, " ").trim();
  const stage = sp.stage ?? "";
  const page = Math.max(1, Number(sp.page ?? 1) || 1);

  const supabase = db();

  // Names are compared on name_norm (lower case, no accents), so "rocio" also finds "Rocío".
  let nameMatches: number[] = [];
  if (q) {
    const folded = q.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const { data: hits } = await supabase.from("contact").select("contact_id").is("merged_into", null).ilike("name_norm", `%${folded}%`).limit(500);
    nameMatches = (hits ?? []).map((h) => h.contact_id);
  }

  let query = supabase
    .from("contact_profile")
    .select("contact_id, display_name, email_norm, phone_norm, city, lifecycle_stage, bookings_count, consent_email", { count: "exact" })
    .is("merged_into", null)
    .order("contact_id")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const ors = [`display_name.ilike.%${q}%`, `email_norm.ilike.%${q}%`, `phone_norm.ilike.%${q}%`, `city.ilike.%${q}%`];
    if (nameMatches.length) ors.push(`contact_id.in.(${nameMatches.join(",")})`);
    query = query.or(ors.join(","));
  }
  if (stage) query = query.eq("lifecycle_stage", stage);

  const { data, count, error } = await query;
  if (error) return <ErrorBox message={error.message} />;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const link = (p: number) => `/contacts?${new URLSearchParams({ ...(q && { q }), ...(stage && { stage }), page: String(p) })}`;

  return (
    <>
      <PageTitle title="Contacts" intro="One row per real person, customer or prospect. The number on the left is minted by the CRM and never changes; email and phone are only attributes used to find someone." />

      <form className="mb-4 flex flex-wrap gap-2" action="/contacts">
        <input name="q" defaultValue={q} placeholder="Search name, email, phone or city" className="w-72 rounded border border-neutral-300 bg-white px-3 py-2 text-sm" />
        <select name="stage" defaultValue={stage} className="rounded border border-neutral-300 bg-white px-3 py-2 text-sm">
          <option value="">All stages</option>
          {Object.entries(STAGE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="rounded bg-neutral-900 px-4 py-2 text-sm text-white">Search</button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr>
              <th className="px-3 py-2">ID</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">Phone</th><th className="px-3 py-2">City</th><th className="px-3 py-2">Stage</th>
              <th className="px-3 py-2 text-right">Bookings</th><th className="px-3 py-2">Consent</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((c) => (
              <tr key={c.contact_id} className="border-t border-neutral-100 hover:bg-neutral-50">
                <td className="px-3 py-2 font-mono text-xs"><Link className="underline" href={`/contacts/${c.contact_id}`}>{c.contact_id}</Link></td>
                <td className="px-3 py-2"><Link href={`/contacts/${c.contact_id}`} className="hover:underline">{c.display_name ?? <em className="text-neutral-400">no name</em>}</Link></td>
                <td className="px-3 py-2 text-neutral-700">{c.email_norm ?? "–"}</td>
                <td className="px-3 py-2 text-neutral-700">{c.phone_norm ?? "–"}</td>
                <td className="px-3 py-2">{c.city ?? "–"}</td>
                <td className="px-3 py-2"><StageBadge stage={c.lifecycle_stage} /></td>
                <td className="px-3 py-2 text-right">{c.bookings_count}</td>
                <td className="px-3 py-2"><ConsentBadge ok={c.consent_email} hasEmail={!!c.email_norm} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-neutral-600">{count} contacts · page {page} of {pages}</span>
        <div className="flex gap-3">
          {page > 1 && <Link className="underline" href={link(page - 1)}>Previous</Link>}
          {page < pages && <Link className="underline" href={link(page + 1)}>Next</Link>}
        </div>
      </div>
    </>
  );
}

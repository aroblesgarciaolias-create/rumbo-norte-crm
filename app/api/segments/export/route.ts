import { db } from "@/lib/supabase";
import { cleanCriteria } from "@/lib/criteria";

export const dynamic = "force-dynamic";

// Exports ONLY what an email campaign needs. Phone, city, spend and history stay in the CRM.
const FIELDS = ["contact_id", "first_name", "email", "favourite_trip_type", "usual_travel_month"] as const;

export async function GET(req: Request) {
  const url = new URL(req.url);
  let parsed: unknown = {};
  try { parsed = JSON.parse(url.searchParams.get("criteria") ?? "{}"); } catch { parsed = {}; }
  const criteria = cleanCriteria(parsed);
  const name = (url.searchParams.get("name") ?? "segment").replace(/[^a-z0-9-]+/gi, "-").toLowerCase();

  const { data, error } = await db().rpc("segment_members", { criteria }).order("contact_id");
  if (error) return new Response(error.message, { status: 500 });

  // Prospects have no booking yet, so their trip type comes from the interest they gave when signing up.
  const members = (data ?? []) as Record<string, unknown>[];
  const missing = members.filter((m) => !m.fav_trip_type).map((m) => m.contact_id);
  const interest: Record<string, string> = {};
  if (missing.length) {
    const { data: signups } = await db().from("interaction").select("contact_id, trip_type, occurred_at")
      .eq("type", "newsletter_signup").in("contact_id", missing).order("occurred_at");
    for (const s of signups ?? []) if (s.trip_type) interest[String(s.contact_id)] = s.trip_type;
  }

  const esc = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = members.map((c) =>
    [c.contact_id, String(c.display_name ?? "").split(" ")[0], c.email_norm, c.fav_trip_type ?? interest[String(c.contact_id)], c.usual_travel_month].map(esc).join(","),
  );
  const csv = [FIELDS.join(","), ...rows].join("\n") + "\n";
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

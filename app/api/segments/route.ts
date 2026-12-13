import { db } from "@/lib/supabase";
import { cleanCriteria } from "@/lib/criteria";

// Saves the DEFINITION of a segment, never its rows.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim().slice(0, 80);
  if (!name) return Response.json({ error: "Give the segment a name." }, { status: 400 });
  const criteria = cleanCriteria(body.criteria);
  const description = String(body.description ?? "").trim().slice(0, 300) || null;
  const { data, error } = await db().from("segment").insert({ name, description, criteria }).select("segment_id").single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ segment_id: data.segment_id });
}

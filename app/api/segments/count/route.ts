import { db } from "@/lib/supabase";
import { cleanCriteria } from "@/lib/criteria";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const criteria = cleanCriteria(body.criteria);
  const { data, error } = await db().rpc("segment_count", { criteria });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ count: Number(data), criteria });
}

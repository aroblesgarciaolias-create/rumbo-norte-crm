import { db } from "@/lib/supabase";

// Runs the identity resolution again. It is idempotent: rows already resolved
// are never reconsidered, so a second run reports zeros and creates nothing.
export async function POST() {
  const { data, error } = await db().rpc("run_resolution");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

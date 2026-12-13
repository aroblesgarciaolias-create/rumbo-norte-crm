import "server-only";
import { createClient } from "@supabase/supabase-js";

// Server-only: the secret key must never reach the browser.
// Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local and in Vercel.
export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variables.");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

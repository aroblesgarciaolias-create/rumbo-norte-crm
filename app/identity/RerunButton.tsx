"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RerunButton() {
  const router = useRouter();
  const [state, setState] = useState<string | null>(null);
  async function run() {
    setState("Running…");
    const r = await fetch("/api/resolve", { method: "POST" });
    const d = await r.json();
    if (!r.ok) { setState(`Error: ${d.error}`); return; }
    const t = d.this_run;
    setState(`Done. This run: ${t.pass1_email} by email, ${t.pass2_phone} by phone, ${t.pass3_flagged_rows} flagged, ${t.pass4_queued_rows} queued, ${t.pass5_new_contacts} new contacts.`);
    router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={run} className="rounded bg-neutral-900 px-4 py-2 text-sm text-white">Run the resolution again</button>
      {state && <span className="text-sm text-neutral-700">{state}</span>}
    </div>
  );
}

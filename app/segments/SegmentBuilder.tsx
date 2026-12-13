"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Criteria } from "@/lib/criteria";
import { SOURCE_KEYS, STAGE_KEYS, TRIP_TYPES } from "@/lib/criteria";
import { MONTHS, SOURCE_LABEL, STAGE_LABEL } from "@/lib/format";

export default function SegmentBuilder({ initial, initialName }: { initial: Criteria; initialName?: string }) {
  const router = useRouter();
  const [c, setC] = useState<Criteria>(initial);
  const [result, setResult] = useState<{ for: string; count: number | null }>({ for: "", count: null });
  const [name, setName] = useState(initialName ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const key = JSON.stringify(c);
  const loading = result.for !== key;
  const count = result.count;

  // live count: re-runs the rule every time a criterion changes
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/segments/count", { method: "POST", body: JSON.stringify({ criteria: JSON.parse(key) }), signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => setResult({ for: key, count: d.count ?? null }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [key]);

  const toggle = <T,>(key: "lifecycle_stages" | "usual_months", v: T) => {
    const cur = ((c[key] as T[] | undefined) ?? []);
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    setC({ ...c, [key]: next.length ? next : undefined });
  };
  const setNum = (key: keyof Criteria, v: string) => setC({ ...c, [key]: v === "" ? undefined : Number(v) });

  async function save() {
    setMsg(null);
    if (!name.trim()) { setMsg({ ok: false, text: "Give the segment a name first." }); return; }
    const r = await fetch("/api/segments", { method: "POST", body: JSON.stringify({ name, criteria: c }) });
    const d = await r.json();
    if (!r.ok) { setMsg({ ok: false, text: d.error }); return; }
    setMsg({ ok: true, text: "Saved. The definition is stored, not the people: reopen it later and the count will be recalculated." });
    router.refresh();
  }

  const exportHref = `/api/segments/export?${new URLSearchParams({ criteria: JSON.stringify(c), name: name || "segment" })}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <div className="space-y-5 rounded-lg border border-neutral-200 bg-white p-5 text-sm">
        <fieldset>
          <legend className="mb-2 font-medium">Lifecycle stage</legend>
          <div className="flex flex-wrap gap-3">
            {STAGE_KEYS.map((s) => (
              <label key={s} className="flex items-center gap-1.5">
                <input type="checkbox" checked={c.lifecycle_stages?.includes(s) ?? false} onChange={() => toggle("lifecycle_stages", s)} />
                {STAGE_LABEL[s]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-medium">Usually travels in</legend>
          <div className="flex flex-wrap gap-3">
            {MONTHS.slice(1).map((m, i) => (
              <label key={m} className="flex items-center gap-1.5">
                <input type="checkbox" checked={c.usual_months?.includes(i + 1) ?? false} onChange={() => toggle("usual_months", i + 1)} />
                {m}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block font-medium">Favourite trip type</span>
            <select className="w-full rounded border border-neutral-300 px-2 py-1.5" value={c.fav_trip_type ?? ""} onChange={(e) => setC({ ...c, fav_trip_type: e.target.value || undefined })}>
              <option value="">Any</option>
              {TRIP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Acquired through</span>
            <select className="w-full rounded border border-neutral-300 px-2 py-1.5" value={c.first_source ?? ""} onChange={(e) => setC({ ...c, first_source: e.target.value || undefined })}>
              <option value="">Any source</option>
              {SOURCE_KEYS.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">At least this many bookings</span>
            <input type="number" min={0} className="w-full rounded border border-neutral-300 px-2 py-1.5" value={c.min_bookings ?? ""} onChange={(e) => setNum("min_bookings", e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Total spent at least (€)</span>
            <input type="number" min={0} className="w-full rounded border border-neutral-300 px-2 py-1.5" value={c.min_spent ?? ""} onChange={(e) => setNum("min_spent", e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Newsletter signup more than … days ago</span>
            <input type="number" min={0} className="w-full rounded border border-neutral-300 px-2 py-1.5" value={c.signed_up_more_than_days ?? ""} onChange={(e) => setNum("signed_up_more_than_days", e.target.value)} />
          </label>
          <label className="flex items-center gap-2 pt-6">
            <input type="checkbox" checked={c.exclude_upcoming_trip ?? false} onChange={(e) => setC({ ...c, exclude_upcoming_trip: e.target.checked || undefined })} />
            Exclude people who already have a trip booked
          </label>
        </div>

        <p className="rounded bg-neutral-50 p-3 text-xs text-neutral-600">
          Always applied, cannot be switched off: the person has a usable email <strong>and</strong> has given email consent.
          This filter lives in the database query, not in this form.
        </p>
      </div>

      <div className="space-y-4">
        <div className="rounded-lg border border-neutral-200 bg-white p-5">
          <div className="text-sm text-neutral-500">People in this audience</div>
          <div className={`mt-1 text-4xl font-semibold ${loading ? "text-neutral-300" : ""}`}>{count ?? "…"}</div>
          <a href={exportHref} className="mt-4 block rounded bg-neutral-900 px-3 py-2 text-center text-sm text-white">Export CSV</a>
          <p className="mt-2 text-xs text-neutral-500">Only ID, first name, email, favourite trip type and usual month. Nothing else leaves the CRM.</p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white p-5 text-sm">
          <label className="mb-1 block font-medium">Save as</label>
          <input className="mb-2 w-full rounded border border-neutral-300 px-2 py-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Segment name" />
          <button onClick={save} className="w-full rounded border border-neutral-900 px-3 py-2">Save definition</button>
          {msg && <p className={`mt-2 text-xs ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.text}</p>}
        </div>
      </div>
    </div>
  );
}

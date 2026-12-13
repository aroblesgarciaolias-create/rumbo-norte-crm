import { STAGE_LABEL } from "@/lib/format";

export function PageTitle({ title, intro }: { title: string; intro?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {intro && <p className="mt-2 max-w-3xl text-sm text-neutral-600">{intro}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-neutral-200 bg-white p-5 ${className}`}>{children}</div>;
}

export function ConsentBadge({ ok, hasEmail = true }: { ok: boolean; hasEmail?: boolean }) {
  if (!hasEmail) return <span className="rounded bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">No email</span>;
  return ok ? (
    <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">Email consent</span>
  ) : (
    <span className="rounded bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800">No consent</span>
  );
}

const STAGE_STYLE: Record<string, string> = {
  prospect: "bg-sky-50 text-sky-800",
  first_trip: "bg-violet-50 text-violet-800",
  repeat: "bg-emerald-50 text-emerald-800",
  lapsed: "bg-amber-50 text-amber-800",
};

export function StageBadge({ stage }: { stage: string }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${STAGE_STYLE[stage] ?? "bg-neutral-100"}`}>{STAGE_LABEL[stage] ?? stage}</span>;
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
      Could not load data: {message}
    </div>
  );
}

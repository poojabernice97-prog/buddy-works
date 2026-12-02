"use client";

import {
  buildProgramAnalyticsDashboard,
  type WorkspaceInput,
} from "@/lib/analytics-dashboard";

type Props = {
  workspace: WorkspaceInput | null;
};

export function ProgramAnalyticsDashboard({ workspace }: Props) {
  const data = buildProgramAnalyticsDashboard(workspace);
  const { kpis, projects, usesSampleData } = data;

  return (
    <section className="w-full max-w-5xl" aria-label="Program analytics">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-[#111827]">
          Program analytics
        </h2>
        {usesSampleData ? (
          <span className="rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-0.5 text-[11px] font-medium text-[#6B7280]">
            Sample data
          </span>
        ) : null}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Active projects" value={kpis.activeProjects} />
        <KpiCard label="On-track" value={kpis.onTrack} dot="emerald" />
        <KpiCard label="At-risk" value={kpis.atRisk} dot="amber" />
        <KpiCard label="Open risks" value={kpis.openRaidRisks} dot="rose" />
        <KpiCard label="Blockers" value={kpis.openBlockers} dot="zinc" />
        <KpiCard label="Velocity" value={kpis.velocityLabel} compact />
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Project</th>
              <th className="hidden px-3 py-2.5 sm:table-cell">Status</th>
              <th className="hidden px-3 py-2.5 md:table-cell">Owner</th>
              <th className="px-3 py-2.5">Complete</th>
              <th className="px-3 py-2.5 text-right">Open risks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {projects.map((row) => (
              <tr key={row.id} className="hover:bg-[#FAFAFA]">
                <td className="px-4 py-3 font-medium text-[#111827]">
                  {row.name}
                  {row.isSample ? (
                    <span className="ml-2 text-[10px] font-normal text-[#9CA3AF]">
                      demo
                    </span>
                  ) : null}
                </td>
                <td className="hidden px-3 py-3 sm:table-cell">
                  <StatusPill status={row.status} />
                </td>
                <td className="hidden px-3 py-3 text-[#6B7280] md:table-cell">
                  {row.owner}
                </td>
                <td className="px-3 py-3 text-[#111827]">{row.completionPct}%</td>
                <td className="px-3 py-3 text-right text-[#111827]">
                  {row.openRisks}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function KpiCard({
  label,
  value,
  dot,
  compact,
}: {
  label: string;
  value: number | string;
  dot?: "emerald" | "amber" | "rose" | "zinc";
  compact?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-3 shadow-sm">
      <p className="text-[11px] font-medium text-[#6B7280]">{label}</p>
      <p
        className={`mt-1 flex items-center gap-1.5 font-semibold text-[#111827] ${
          compact ? "text-[12px] leading-snug" : "text-[20px]"
        }`}
      >
        {dot ? <StatusDot tone={dot} /> : null}
        {value}
      </p>
    </div>
  );
}

function StatusPill({ status }: { status: "on-track" | "at-risk" | "blocked" }) {
  const map = {
    "on-track": {
      label: "On-track",
      className: "bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]",
      dot: "emerald" as const,
    },
    "at-risk": {
      label: "At-risk",
      className: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
      dot: "amber" as const,
    },
    blocked: {
      label: "Blocked",
      className: "bg-[#F4F4F5] text-[#3F3F46] border-[#E4E4E7]",
      dot: "zinc" as const,
    },
  };
  const s = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${s.className}`}
    >
      <StatusDot tone={s.dot} />
      {s.label}
    </span>
  );
}

function StatusDot({ tone }: { tone: "emerald" | "amber" | "rose" | "zinc" }) {
  const colors = {
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    zinc: "bg-zinc-400",
  };
  return (
    <span
      className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${colors[tone]}`}
      aria-hidden
    />
  );
}
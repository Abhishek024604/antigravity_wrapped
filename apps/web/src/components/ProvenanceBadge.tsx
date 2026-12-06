import type { ConfidenceStatus, MetricProvenance } from "@agy-wrapped/shared";

const STATUS_STYLES: Record<ConfidenceStatus, string> = {
  measured: "bg-[#00E599] text-[#090A0E] border-[#00E599]",
  derived: "bg-[#3B82F6] text-[#090A0E] border-[#3B82F6]",
  estimated: "bg-[#FFB800] text-[#090A0E] border-[#FFB800]",
  unavailable: "bg-[#272B38] text-[#F7F8FB] border-[#3A4054]"
};

export function ProvenanceBadge({
  provenance,
  compact = false
}: {
  provenance: MetricProvenance;
  compact?: boolean;
}) {
  return (
    <span
      title={`${provenance.definition}${provenance.notes ? ` (${provenance.notes})` : ""}`}
      className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[10px] font-bold font-mono-tabular uppercase tracking-wider ${STATUS_STYLES[provenance.status]}`}
    >
      <span className="w-1.5 h-1.5 bg-current" />
      {compact ? provenance.status : `${provenance.status} · ${provenance.unit}`}
    </span>
  );
}

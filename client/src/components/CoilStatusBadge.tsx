import { coilStatusLabels, type CoilStatus } from "../types/coil"

// Inactive is amber, as an inactive material is
const coilStatusClasses: Record<CoilStatus, string> = {
    available: "bg-success-bg text-success",
    in_process: "bg-accent-soft text-accent",
    partial: "bg-partial-bg text-partial",
    consumed: "bg-neutral-bg text-neutral",
    inactive: "bg-warning-bg text-warning-text"
}

export default function CoilStatusBadge({ status }: { status: CoilStatus }) {
    return (
        <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${coilStatusClasses[status]}`}
        >
            {coilStatusLabels[status]}
        </span>
    )
}

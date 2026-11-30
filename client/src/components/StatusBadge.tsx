type StatusBadgeProps = {
    isActive: boolean
}

export default function StatusBadge({ isActive }: StatusBadgeProps) {
    return isActive ? (
        <span className="rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success">
            Activo
        </span>
    ) : (
        <span className="rounded-full border border-dashed border-ink-soft px-2.5 py-1 text-xs font-semibold text-ink-soft">
            Inactivo
        </span>
    )
}

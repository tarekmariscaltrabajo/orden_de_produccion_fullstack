type StatusBadgeProps = {
    isActive: boolean
}

export default function StatusBadge({ isActive }: StatusBadgeProps) {
    return isActive ? (
        <span className="rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success">
            Activo
        </span>
    ) : (
        <span className="rounded-full bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning-text">
            Inactivo
        </span>
    )
}

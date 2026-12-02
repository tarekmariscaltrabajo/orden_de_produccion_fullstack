import { orderStatusLabels, type OrderStatus } from "../types/order"

// Inactive is amber, as an inactive coil is
const orderStatusClasses: Record<OrderStatus, string> = {
    open: "bg-accent-soft text-accent",
    closed: "bg-neutral-bg text-neutral",
    inactive: "bg-warning-bg text-warning-text"
}

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
    return (
        <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${orderStatusClasses[status]}`}
        >
            {orderStatusLabels[status]}
        </span>
    )
}

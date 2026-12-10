import { Link } from "react-router"
import OrderStatusBadge from "../OrderStatusBadge"
import type { TraceCoilOrder, TracePart } from "../../types/traceability"
import { formatNumber } from "../../utils/format"
import { positionLabels, traceLink } from "../../utils/trace"

// What an order made of each part number: what entered the stock, or what it has captured
export function PartsMade({ order, parts }: { order: { status: string }; parts: TracePart[] }) {
    if (order.status === "inactive") return <span>no hizo producto</span>
    return (
        <span className="flex flex-wrap gap-x-3 gap-y-0.5">
            {parts.map((part) => (
                <span key={part.id} className="whitespace-nowrap">
                    <Link
                        to={traceLink(
                            `numeros-de-parte/${part.partNumber.id}`,
                            part.partNumber.code
                        )}
                        className="font-mono text-accent underline-offset-2 hover:underline"
                    >
                        {part.partNumber.code}
                    </Link>{" "}
                    <span className="text-ink-soft">{positionLabels[part.position]}</span>{" "}
                    <span className="tabular-nums">
                        {formatNumber(part.enteredPieces ?? part.pieces)}
                    </span>
                </span>
            ))}
            {order.status === "open" && (
                <span className="text-warning-text">capturadas · entran al cerrar</span>
            )}
        </span>
    )
}

// The orders of a coil by subfolio. The deactivated ones in gray: they used a subfolio but made
// no product. The current one, if any, is marked instead of linked
export default function CoilOrderList({
    orders,
    currentId
}: {
    orders: TraceCoilOrder[]
    currentId?: number
}) {
    return (
        <ul className="flex flex-col text-sm">
            {orders.map((order) => {
                const isCurrent = order.id === currentId
                const isInactive = order.status === "inactive"
                return (
                    <li
                        key={order.id}
                        className={`grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 border-b border-line px-2 py-3 last:border-b-0 ${
                            isCurrent ? "rounded-lg bg-accent-soft/60" : ""
                        } ${isInactive ? "text-ink-soft" : ""}`}
                    >
                        <span
                            className={`font-mono ${isCurrent ? "font-bold" : ""} ${isInactive ? "line-through" : ""}`}
                        >
                            {order.subfolio}
                        </span>
                        <span className="flex min-w-0 flex-col gap-1">
                            <span className="flex flex-wrap items-baseline gap-x-3">
                                {isCurrent ? (
                                    <span className="font-semibold">Orden {order.number}</span>
                                ) : (
                                    <Link
                                        to={traceLink(`ordenes/${order.id}`, order.subfolio)}
                                        className={`font-semibold underline-offset-2 hover:underline ${isInactive ? "text-ink-soft" : "text-accent"}`}
                                    >
                                        Orden {order.number}
                                    </Link>
                                )}
                                <span className="text-ink-soft">
                                    {isInactive
                                        ? "no usó acero"
                                        : `lote ${order.lot} · prensa ${order.pressNumber}`}
                                </span>
                                {isCurrent && <span className="text-ink-soft">· esta orden</span>}
                            </span>
                            {isInactive ? (
                                order.inactiveReason && (
                                    <span className="text-xs">Motivo: {order.inactiveReason}</span>
                                )
                            ) : (
                                <PartsMade order={order} parts={order.parts} />
                            )}
                        </span>
                        <OrderStatusBadge status={order.status} />
                    </li>
                )
            })}
        </ul>
    )
}

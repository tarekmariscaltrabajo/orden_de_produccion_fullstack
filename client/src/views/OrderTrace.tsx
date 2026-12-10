import type { ReactNode } from "react"
import { InformationCircleIcon } from "@heroicons/react/24/outline"
import { Link, useLoaderData } from "react-router"
import CoilOrderList from "../components/trace/CoilOrderList"
import OrderStatusBadge from "../components/OrderStatusBadge"
import { SectionCard } from "../components/SectionCard"
import type { orderTraceLoader } from "../loaders/traceabilityLoaders"
import { formatDateTime, formatDay, formatNumber } from "../utils/format"
import { coilUseLabel, positionLabels, readLot, traceLink } from "../utils/trace"

type StepProps = { label: string; found?: boolean; children: ReactNode }

// A step of the chain. The one that was searched stands out
function Step({ label, found = false, children }: StepProps) {
    return (
        <li
            aria-current={found ? "true" : undefined}
            className={`flex min-w-0 flex-col gap-1.5 rounded-lg p-3.5 text-sm ${
                found ? "border-2 border-accent bg-accent-soft" : "border border-line bg-page"
            }`}
        >
            <span
                className={`text-[11px] font-bold tracking-wide uppercase ${found ? "text-accent" : "text-ink-soft"}`}
            >
                {label}
                {found && " · buscado"}
            </span>
            {children}
        </li>
    )
}

const linkClass = "font-semibold text-accent underline-offset-2 hover:underline"

// The chain of one order: where its steel came from and what it made. The step that was
// searched (its lot, subfolio or number) stands out
export default function OrderTrace() {
    const { trace, search } = useLoaderData<typeof orderTraceLoader>()
    const { coil, order, parts, coilOrders } = trace
    const found =
        search === order.lot
            ? "lot"
            : search === order.subfolio
              ? "subfolio"
              : search === String(order.number)
                ? "order"
                : null
    const lot = readLot(order.lot)

    return (
        <div className="flex flex-col gap-5">
            <section
                aria-labelledby="cadena"
                className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5"
            >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 id="cadena" className="text-lg font-bold">
                        {found === "lot" ? (
                            <>
                                Lote <span className="font-mono">{order.lot}</span>
                            </>
                        ) : (
                            <>Orden {order.number}</>
                        )}
                    </h2>
                    {lot && (
                        <span className="text-sm text-ink-soft">
                            Lote: día juliano {lot.julianDay} · prensa {lot.press} · turno{" "}
                            {lot.shift} · folio {lot.folio}
                        </span>
                    )}
                </div>

                <ol className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2">
                    <Step label="Proveedor">
                        {coil.supplier ? (
                            <span className="font-bold">{coil.supplier.name}</span>
                        ) : (
                            <span className="font-semibold text-warning-text">Sin proveedor</span>
                        )}
                        <span className="text-ink-soft">
                            Factura{" "}
                            <Link to={traceLink("facturas", coil.invoice)} className={linkClass}>
                                {coil.invoice}
                            </Link>
                        </span>
                        <span className="text-xs text-ink-soft">
                            {coil.invoiceCoilCount === 1
                                ? "El único rollo de esta factura"
                                : `${coil.invoiceCoilCount} rollos en esta factura`}
                        </span>
                    </Step>
                    <Step label="Rollo">
                        <Link
                            to={traceLink(`rollos/${coil.id}`, coil.folio)}
                            className={`${linkClass} font-mono`}
                        >
                            {coil.folio}
                        </Link>
                        <span className="truncate font-mono" title={coil.material.code}>
                            {coil.material.code}
                        </span>
                        <span className="text-xs text-ink-soft">
                            Rollo {coil.coilNumber} · {formatNumber(coil.weightKg, 2)} kg
                        </span>
                    </Step>
                    <Step label="Consumo" found={found === "subfolio"}>
                        <span className="font-mono font-bold">{order.subfolio}</span>
                        <span>{formatNumber(order.startWeightKg, 2)} kg de inicio</span>
                        <span className="text-xs text-ink-soft">
                            {coilUseLabel(order.subfolio)}
                        </span>
                    </Step>
                    <Step label="Orden" found={found === "order"}>
                        <Link to={`/ordenes/${order.id}`} className={linkClass}>
                            {order.number}
                        </Link>
                        <span>
                            Prensa {order.pressNumber} · turno {order.shift}
                        </span>
                        <span className="truncate font-mono text-xs" title={order.die.name}>
                            {order.die.name}
                        </span>
                        <span>
                            <OrderStatusBadge status={order.status} />
                        </span>
                    </Step>
                    <Step label="Lote" found={found === "lot"}>
                        <span className="font-mono font-bold">{order.lot}</span>
                        <span className="text-xs text-ink-soft">El de las etiquetas</span>
                    </Step>
                    <Step label="Producto terminado">
                        {order.status === "inactive" ? (
                            <span className="text-warning-text">
                                Dada de baja: no hizo producto
                            </span>
                        ) : (
                            <>
                                {parts.map((part) => (
                                    <span key={part.id} className="flex flex-col">
                                        <Link
                                            to={traceLink(
                                                `numeros-de-parte/${part.partNumber.id}`,
                                                part.partNumber.code
                                            )}
                                            className={`${linkClass} font-mono`}
                                        >
                                            {part.partNumber.code} · {positionLabels[part.position]}
                                        </Link>
                                        <span>
                                            {formatNumber(part.enteredPieces ?? part.pieces)}{" "}
                                            {part.enteredPieces === null
                                                ? "capturadas"
                                                : "piezas buenas"}
                                        </span>
                                    </span>
                                ))}
                                <span
                                    className={`text-xs ${order.status === "open" ? "text-warning-text" : "text-ink-soft"}`}
                                >
                                    {order.status === "open"
                                        ? "Entran a existencia al cerrar la orden"
                                        : parts[0]?.enteredDay
                                          ? `Entraron a existencia el ${formatDay(parts[0].enteredDay)}`
                                          : "Entraron a existencia al cerrar"}
                                </span>
                            </>
                        )}
                    </Step>
                </ol>

                <div className="flex justify-between gap-3 text-xs text-ink-soft">
                    <span>← Hacia atrás: de dónde vino el acero</span>
                    <span className="text-right">Hacia adelante: qué se hizo con él →</span>
                </div>

                {order.status === "inactive" ? (
                    <p className="rounded-lg border border-warning bg-warning-bg px-3.5 py-2.5 text-sm text-warning-text">
                        <span className="font-semibold">Dada de baja.</span> {order.inactiveReason}
                    </p>
                ) : (
                    <p className="flex items-start gap-2.5 rounded-lg border border-dashed border-line-strong px-3.5 py-3 text-sm text-ink-soft">
                        <InformationCircleIcon
                            className="mt-px size-4.5 shrink-0"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        La cadena llega hasta la entrada a existencia. A qué cliente salieron estas
                        piezas depende de que la salida guarde el lote: pendiente de confirmar en
                        planta.
                    </p>
                )}
            </section>

            <div className="flex flex-wrap items-start gap-5">
                <div className="min-w-0 flex-[1_1_420px]">
                    <SectionCard
                        title={`Lo que hizo la orden ${order.number}`}
                        aside={
                            order.closedAt
                                ? `Cerrada el ${formatDateTime(order.closedAt)}`
                                : order.status === "open"
                                  ? "Abierta: lo capturado hasta ahora"
                                  : undefined
                        }
                    >
                        <div className="overflow-x-auto rounded-lg border border-line">
                            <table className="w-full text-sm whitespace-nowrap">
                                <thead>
                                    <tr className="bg-page text-left text-xs text-ink-soft">
                                        <th className="px-3 py-2.5 font-semibold">
                                            Número de parte
                                        </th>
                                        <th className="px-3 py-2.5 text-right font-semibold">
                                            Meta
                                        </th>
                                        <th className="px-3 py-2.5 text-right font-semibold">
                                            Buenas
                                        </th>
                                        <th className="px-3 py-2.5 text-right font-semibold">
                                            Scrap
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {parts.map((part) => (
                                        <tr key={part.id} className="border-t border-line">
                                            <td className="px-3 py-2.5 font-mono">
                                                {part.partNumber.code} ·{" "}
                                                {positionLabels[part.position]}
                                            </td>
                                            <td className="px-3 py-2.5 text-right tabular-nums">
                                                {formatNumber(part.goalPieces)}
                                            </td>
                                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                                                {formatNumber(part.pieces)}
                                            </td>
                                            <td className="px-3 py-2.5 text-right tabular-nums">
                                                {formatNumber(part.scrapPieces)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-xs text-ink-soft">
                            Sale de su captura por hora. Para el detalle hora por hora,{" "}
                            <Link to={`/ordenes/${order.id}`} className={linkClass}>
                                la orden
                            </Link>
                            .
                        </p>
                    </SectionCard>
                </div>
                <div className="min-w-0 flex-[1_1_420px]">
                    <SectionCard title={`El resto del rollo ${coil.folio}`}>
                        <CoilOrderList orders={coilOrders} currentId={order.id} />
                        <p className="text-xs text-ink-soft">
                            Si un rollo sale mal, aquí están los otros lotes que hizo.
                        </p>
                    </SectionCard>
                </div>
            </div>
        </div>
    )
}

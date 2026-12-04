import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline"
import { Link } from "react-router"
import type { CoilDetail, Consumption } from "../types/coilDetail"
import { formatNumber } from "../utils/format"
import OrderStatusBadge from "./OrderStatusBadge"
import { SectionCard } from "./SectionCard"

const kg = (value: number) => formatNumber(value, 2)
const th = "border-b border-line px-2.5 py-2.5 font-semibold"
const cell = "border-b border-line px-2.5 py-2.5"
const number = `${cell} text-right tabular-nums`
const dash = <span className="text-ink-soft">—</span>

// The orders of a coil, counted by status: 2 órdenes · 1 cerrada, 1 dada de baja
function summaryOf(consumptions: Consumption[]) {
    const count = (status: Consumption["status"]) =>
        consumptions.filter((consumption) => consumption.status === status).length
    const parts = [
        [count("closed"), "cerrada", "cerradas"],
        [count("inactive"), "dada de baja", "dadas de baja"],
        [count("open"), "abierta", "abiertas"]
    ] as const
    const total = consumptions.length
    return `${total} ${total === 1 ? "orden" : "órdenes"} · ${parts
        .filter(([n]) => n > 0)
        .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`)
        .join(", ")}`
}

function Row({ consumption }: { consumption: Consumption }) {
    const order = (
        <Link
            to={`/ordenes/${consumption.id}`}
            className={`font-semibold underline ${consumption.status === "inactive" ? "text-ink-soft" : "text-accent"}`}
        >
            {consumption.number}
        </Link>
    )
    const lead = (
        <>
            <td className={`${cell} font-mono font-semibold`}>{consumption.subfolio}</td>
            <td className={cell}>{order}</td>
            <td className={`${cell} font-mono`}>{consumption.lot}</td>
            <td className={cell}>
                {consumption.pressNumber} · {consumption.shift}
            </td>
        </>
    )

    if (consumption.status === "inactive") {
        return (
            <tr className="text-ink-soft">
                {lead}
                <td colSpan={6} className={`${cell} whitespace-normal`}>
                    Se dio de baja
                    {consumption.inactiveReason ? `: “${consumption.inactiveReason}”` : ""}. No usó
                    acero.
                </td>
                <td className={cell}>
                    <OrderStatusBadge status="inactive" />
                </td>
            </tr>
        )
    }

    const isOpen = consumption.status === "open"
    let leftover = dash
    if (isOpen) {
        leftover = (
            <span className="font-semibold text-accent">En prensa {consumption.pressNumber}</span>
        )
    } else if (consumption.steelFinished) {
        leftover = <span className="text-ink-soft">se acabó</span>
    } else if (consumption.leftoverKg !== null) {
        leftover = <span className="font-semibold">{kg(consumption.leftoverKg)}</span>
    }
    const difference = consumption.differenceKg
    return (
        <tr className={isOpen ? "bg-accent-soft/40" : undefined}>
            {lead}
            <td className={number}>{kg(consumption.startWeightKg)}</td>
            <td className={number}>{formatNumber(consumption.strokesUsed ?? 0)}</td>
            <td className={number}>{kg(consumption.steelUsedKg ?? 0)}</td>
            <td className={number}>
                {consumption.tipsAndTailsKg === null ? dash : kg(consumption.tipsAndTailsKg)}
            </td>
            <td className={number}>{leftover}</td>
            <td className={number}>
                {difference === null ? (
                    dash
                ) : (
                    <>
                        {kg(difference)}{" "}
                        <span className="text-ink-soft">
                            ({formatNumber((difference / consumption.startWeightKg) * 100, 2)} %)
                        </span>
                        {consumption.tipsAndTailsKg === null && (
                            <span className="block text-xs text-ink-soft">sin puntas y colas</span>
                        )}
                    </>
                )}
            </td>
            <td className={cell}>
                <OrderStatusBadge status={consumption.status} />
            </td>
        </tr>
    )
}

// One consumption per order of the coil, by subfolio, the next order's subfolio after them,
// and the totals of the closed ones
export default function CoilConsumptionsSection({ coil }: { coil: CoilDetail }) {
    const { consumptions, nextOrder } = coil

    if (consumptions.length === 0) {
        return (
            <SectionCard title="Consumos" aside="Un consumo por orden">
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong bg-page px-5 py-7 text-center">
                    <ClipboardDocumentListIcon
                        className="size-7 text-ink-soft"
                        strokeWidth={1.5}
                        aria-hidden="true"
                    />
                    <p className="font-semibold">
                        Este rollo todavía no se ha usado en ninguna orden
                    </p>
                    {nextOrder && (
                        <p className="max-w-lg text-sm text-ink-soft">
                            Cuando se asigne a la primera, aquí aparece el subfolio{" "}
                            <span className="font-mono font-semibold text-ink">
                                {nextOrder.subfolio}
                            </span>{" "}
                            con un peso de inicio de {kg(nextOrder.startWeightKg)} kg, y después sus
                            golpes, acero usado, puntas y colas y sobrante.
                        </p>
                    )}
                </div>
            </SectionCard>
        )
    }

    const closed = consumptions.filter((consumption) => consumption.status === "closed")
    const total = (pick: (consumption: Consumption) => number | null) =>
        closed.reduce((sum, consumption) => sum + (pick(consumption) ?? 0), 0)

    return (
        <SectionCard title="Consumos" aside={summaryOf(consumptions)}>
            <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-[13.5px] whitespace-nowrap">
                    <thead>
                        <tr className="bg-page text-left text-xs text-ink-soft">
                            <th scope="col" className={th}>
                                Subfolio
                            </th>
                            <th scope="col" className={th}>
                                Orden
                            </th>
                            <th scope="col" className={th}>
                                Lote
                            </th>
                            <th scope="col" className={th}>
                                Prensa · turno
                            </th>
                            {[
                                "Peso inicio",
                                "Golpes",
                                "Acero usado",
                                "Puntas y colas",
                                "Sobrante",
                                "Diferencia"
                            ].map((label) => (
                                <th key={label} scope="col" className={`${th} text-right`}>
                                    {label}
                                </th>
                            ))}
                            <th scope="col" className={th}>
                                Estado
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {consumptions.map((consumption) => (
                            <Row key={consumption.id} consumption={consumption} />
                        ))}
                        {nextOrder && (
                            <tr className="text-ink-soft">
                                <td className={`${cell} font-mono font-semibold`}>
                                    {nextOrder.subfolio}
                                </td>
                                <td colSpan={3} className={cell}>
                                    Se crea con la siguiente orden
                                </td>
                                <td className={number}>{kg(nextOrder.startWeightKg)}</td>
                                <td colSpan={6} className={cell}>
                                    —
                                </td>
                            </tr>
                        )}
                    </tbody>
                    {closed.length > 0 && (
                        <tfoot className="bg-page font-bold">
                            <tr>
                                <td colSpan={5} className="px-2.5 py-2.5">
                                    Órdenes cerradas
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {formatNumber(total((consumption) => consumption.strokesUsed))}
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {kg(total((consumption) => consumption.steelUsedKg))}
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {kg(total((consumption) => consumption.tipsAndTailsKg))}
                                </td>
                                <td />
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {kg(total((consumption) => consumption.differenceKg))}
                                </td>
                                <td />
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
            <p className="rounded-lg bg-page px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">
                <strong className="font-semibold text-ink">Acero usado</strong> = golpes × gross
                weight; los golpes salen de las horas capturadas.{" "}
                <strong className="font-semibold text-ink">Diferencia</strong> = peso inicio − acero
                usado − puntas y colas − sobrante: lo que no cuadra. Si no se registraron las puntas
                y colas, la diferencia las incluye.
            </p>
        </SectionCard>
    )
}

import type { ReactNode } from "react"
import { Link } from "react-router"
import type { CoilDetail } from "../types/coilDetail"
import { positionLabels } from "../types/partNumber"
import { formatGrossWeight, formatNumber } from "../utils/format"
import OrderLink from "./OrderLink"

function Step({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-line bg-page px-3.5 py-3">
            <p className="text-xs text-ink-soft">{label}</p>
            <p className="text-lg font-bold break-all tabular-nums">{value}</p>
            {note && <p className="text-xs text-ink-soft">{note}</p>}
        </div>
    )
}

// What the coil's next order would make: from what it has left, with the die of its orders, as
// the coil always runs on the same die. Before its first order, with the die of its material. While an order has it on a press, that waits for its
// closing; a consumed or inactive coil has no next order
export default function CoilNextOrderSection({ coil }: { coil: CoilDetail }) {
    const { nextOrder } = coil
    const open = coil.consumptions.find((consumption) => consumption.status === "open")

    if (!nextOrder) {
        if (!open) return null
        return (
            <section className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-white p-6">
                <h2 className="text-lg font-bold">Meta de la siguiente orden</h2>
                <p className="text-sm text-ink-soft">
                    Se calcula cuando se cierre la <OrderLink order={open} /> y se pese su sobrante:
                    hasta entonces no se sabe con cuánto acero arranca la siguiente.
                </p>
            </section>
        )
    }

    const isFirst = coil.consumptions.length === 0
    const lastClosed = coil.consumptions.findLast((consumption) => consumption.status === "closed")
    const total = nextOrder.parts.reduce((sum, part) => sum + part.goalPieces, 0)
    const scrap = `${formatNumber(coil.scrapPercent, 2)} %`

    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-6">
            <div className="flex flex-col gap-1">
                <h2 className="text-lg font-bold">
                    Meta si se usa en la {isFirst ? "primera" : "siguiente"} orden (
                    {nextOrder.subfolio})
                </h2>
                <p className="text-sm text-ink-soft">
                    {nextOrder.die && nextOrder.dieFrom === "material" ? (
                        <>
                            En{" "}
                            <Link
                                to={`/catalogos/troqueles/${nextOrder.die.id}/editar`}
                                className="font-mono text-accent underline"
                            >
                                {nextOrder.die.name}
                            </Link>
                            , el troquel de su material. Con otro troquel, la meta cambia.
                        </>
                    ) : nextOrder.die ? (
                        <>
                            Con el troquel de sus órdenes,{" "}
                            <Link
                                to={`/catalogos/troqueles/${nextOrder.die.id}/editar`}
                                className="font-mono text-accent underline"
                            >
                                {nextOrder.die.name}
                            </Link>
                            : el rollo siempre va con él.
                        </>
                    ) : (
                        "Las piezas dependen del troquel, que se elige al crear la orden. Después el rollo siempre va con ese troquel."
                    )}
                </p>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
                <Step
                    label="Peso inicio"
                    value={`${formatNumber(nextOrder.startWeightKg, 2)} kg`}
                    note={
                        lastClosed ? (
                            <>
                                el sobrante de la <OrderLink order={lastClosed} />
                            </>
                        ) : (
                            "el rollo completo"
                        )
                    }
                />
                <Step label="Scrap del rollo" value={scrap} note="incluye puntas y colas" />
                <Step
                    label="÷ Gross weight"
                    value={
                        <span className="font-mono">{formatGrossWeight(coil.grossWeightKg)}</span>
                    }
                />
                <Step
                    label="= Golpes posibles"
                    value={formatNumber(nextOrder.strokes)}
                    note="redondeado hacia abajo"
                />
                {nextOrder.die ? (
                    <div className="flex min-w-0 flex-col gap-1 rounded-lg border-2 border-accent bg-accent-soft/40 px-3 py-2.5">
                        <p className="text-xs font-semibold text-accent">Piezas esperadas</p>
                        <p className="text-lg font-bold tabular-nums">{formatNumber(total)}</p>
                        <p className="text-xs">
                            {nextOrder.parts
                                .map(
                                    (part) =>
                                        `${formatNumber(part.goalPieces)} ${positionLabels[part.position]}`
                                )
                                .join(" + ")}{" "}
                            {coil.scrapPercent > 0 ? `· −${scrap} scrap` : "· sin scrap"}
                        </p>
                    </div>
                ) : (
                    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-dashed border-stock-line bg-accent-soft px-3.5 py-3">
                        <p className="text-xs font-semibold text-accent">Piezas esperadas</p>
                        <p className="text-lg font-bold text-ink-soft">—</p>
                        <p className="text-xs">al elegir el troquel en la orden</p>
                    </div>
                )}
            </div>
        </section>
    )
}

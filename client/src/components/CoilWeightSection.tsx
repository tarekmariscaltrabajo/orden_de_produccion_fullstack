import type { ReactNode } from "react"
import { Link } from "react-router"
import type { CoilDetail } from "../types/coilDetail"
import { formatNumber } from "../utils/format"
import OrderLink from "./OrderLink"
import { SectionCard } from "./SectionCard"

const kgUnit = <span className="text-[15px] font-medium text-ink-soft">kg</span>

function Figure({
    label,
    note,
    children
}: {
    label: string
    note?: ReactNode
    children: ReactNode
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm text-ink-soft">{label}</p>
            <p className="text-[26px] font-bold break-all tabular-nums">{children}</p>
            {note && <p className="text-[13px] text-ink-soft">{note}</p>}
        </div>
    )
}

// The hatch of the steel an open order has on a press: still the coil's, not available
const inPress =
    "bg-[repeating-linear-gradient(135deg,var(--color-stock)_0_6px,var(--color-accent-soft)_6px_12px)]"

type Segment = { key: string; label: string; kg: number; className: string; swatch?: string }

// Where the received steel went, from the closed orders, and what is left: available, on a
// press, or unused in an inactive coil
function segmentsOf(coil: CoilDetail): Segment[] {
    const closed = coil.consumptions.filter((consumption) => consumption.status === "closed")
    const sum = (pick: (consumption: CoilDetail["consumptions"][number]) => number) =>
        Math.round(closed.reduce((total, consumption) => total + pick(consumption), 0) * 100) / 100
    const used = sum((consumption) => consumption.steelUsedKg ?? 0)
    const tips = sum((consumption) => consumption.tipsAndTailsKg ?? 0)
    const difference = sum((consumption) => consumption.differenceKg ?? 0)
    const open = coil.consumptions.find((consumption) => consumption.status === "open")
    const rest = open
        ? open.startWeightKg
        : (coil.availableKg ?? Math.max(0, coil.weightKg - used - tips - difference))

    const segments: Segment[] = []
    if (closed.length > 0) {
        segments.push(
            { key: "used", label: "Acero usado", kg: used, className: "bg-accent" },
            { key: "tips", label: "Puntas y colas", kg: tips, className: "bg-[#c77a1a]" },
            { key: "difference", label: "Diferencia", kg: difference, className: "bg-ink-soft" }
        )
    }
    if (open) {
        segments.push({ key: "press", label: "En prensa", kg: rest, className: inPress })
    } else if (coil.status === "inactive") {
        segments.push({ key: "unused", label: "Sin usar", kg: rest, className: "bg-neutral-bg" })
    } else {
        segments.push({ key: "available", label: "Disponible", kg: rest, className: "bg-stock" })
    }
    return segments
}

const percentOf = (value: number, of: number) => (of > 0 ? (value / of) * 100 : 0)

// The coil's weight: what was received, what it has for its next order, and where the steel
// went, order after order
export default function CoilWeightSection({ coil }: { coil: CoilDetail }) {
    const open = coil.consumptions.find((consumption) => consumption.status === "open")
    const lastClosed = coil.consumptions.findLast((consumption) => consumption.status === "closed")
    const segments = segmentsOf(coil)
    // The bar shares out what each part weighs; a difference below 0 takes no room
    const room = segments.reduce((total, segment) => total + Math.max(0, segment.kg), 0)
    const summary = segments
        .map(
            (segment) =>
                `${segment.label} ${formatNumber(percentOf(segment.kg, coil.weightKg), 2)} %`
        )
        .join(", ")

    let available: ReactNode
    let availableNote: ReactNode
    if (coil.openOrder) {
        available = (
            <Link
                to={`/ordenes/${coil.openOrder.id}`}
                className="text-[22px] text-accent underline"
            >
                En prensa {coil.openOrder.pressNumber}
            </Link>
        )
        availableNote = (
            <>
                la tiene la <OrderLink order={coil.openOrder} />: su sobrante se pesa al cerrarla
            </>
        )
    } else if (coil.availableKg === null) {
        available = "—"
        availableNote = "el rollo está dado de baja"
    } else {
        available = (
            <>
                <span className="text-accent">{formatNumber(coil.availableKg, 2)}</span> {kgUnit}
            </>
        )
        availableNote =
            coil.status === "consumed" ? (
                "se acabó su acero"
            ) : lastClosed ? (
                <>
                    lo que pesó el sobrante de la <OrderLink order={lastClosed} />
                </>
            ) : undefined
    }

    const lastSequence = coil.consumptions.at(-1)?.coilSequence
    let next: ReactNode
    if (coil.nextOrder) {
        next = (
            <Figure
                label={coil.consumptions.length === 0 ? "Primer subfolio" : "Siguiente subfolio"}
            >
                <span className="font-mono">{coil.nextOrder.subfolio}</span>
            </Figure>
        )
    } else if (open) {
        next = (
            <Figure
                label="Siguiente subfolio"
                note={
                    <>
                        al cerrar la <OrderLink order={open} />
                    </>
                }
            >
                <span className="font-mono text-ink-soft">
                    {coil.folio}.{(lastSequence ?? 0) + 1}
                </span>
            </Figure>
        )
    } else {
        next = (
            <Figure
                label="Siguiente subfolio"
                note={coil.status === "consumed" ? "ya no va en otra orden" : "dado de baja"}
            >
                —
            </Figure>
        )
    }

    return (
        <SectionCard title="Peso del rollo">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
                <Figure label="Recibido">
                    {formatNumber(coil.weightKg, 2)} {kgUnit}
                </Figure>
                <Figure label="Disponible" note={availableNote}>
                    {available}
                </Figure>
                {next}
            </div>
            <div
                role="img"
                aria-label={`Del peso recibido: ${summary}`}
                className="flex h-5 gap-0.5 overflow-hidden rounded-md"
            >
                {segments.map((segment) =>
                    segment.kg > 0 ? (
                        <div
                            key={segment.key}
                            className={`min-w-1 ${segment.className}`}
                            style={{ flexGrow: segment.kg / (room || 1), flexBasis: 0 }}
                        />
                    ) : null
                )}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                {segments.map((segment) => (
                    <span key={segment.key} className="flex items-center gap-2">
                        <span
                            className={`size-3 rounded-[3px] ${segment.className} ${
                                segment.key === "available" || segment.key === "press"
                                    ? "border border-stock-line"
                                    : ""
                            }`}
                        />
                        {segment.label} {formatNumber(segment.kg, 2)} kg ·{" "}
                        {formatNumber(percentOf(segment.kg, coil.weightKg), 2)} %
                    </span>
                ))}
            </div>
            <p className="text-[13px] text-ink-soft">
                {coil.consumptions.some((consumption) => consumption.status === "closed") ? (
                    <>
                        Suma de las órdenes cerradas.
                        {open && (
                            <>
                                {" "}
                                Lo que la <OrderLink order={open} /> use se suma cuando se cierre.
                            </>
                        )}
                    </>
                ) : (
                    "Todavía no se ha cerrado ninguna orden: acero usado, puntas y colas y diferencia aparecen con la primera."
                )}
            </p>
        </SectionCard>
    )
}

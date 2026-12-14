import type { ReactNode } from "react"
import { Link } from "react-router"
import type { CoilDetail, CoilLogEvent } from "../types/coilDetail"
import { formatDateTime, formatNumber } from "../utils/format"
import CoilStatusBadge from "./CoilStatusBadge"

const kg = (value: number) => `${formatNumber(value, 2)} kg`

function OrderLink({ order }: { order: { id: number; number: number } }) {
    return (
        <Link to={`/ordenes/${order.id}`} className="font-semibold text-accent underline">
            {order.number}
        </Link>
    )
}

const subfolio = (value: string) => <span className="font-mono">{value}</span>

// One line of the log, in the plant's words
function describe(entry: CoilLogEvent): ReactNode {
    switch (entry.event) {
        case "registered":
            return <>Se registró el rollo con {kg(entry.weightKg)}</>
        case "orderCreated":
            return (
                <>
                    Se creó la orden <OrderLink order={entry.order} /> con el subfolio{" "}
                    {subfolio(entry.order.subfolio)} y {kg(entry.startWeightKg)}
                    {entry.otherMaterial && (
                        <>
                            {" "}
                            en el troquel{" "}
                            <span className="font-mono">{entry.otherMaterial.dieName}</span>, que
                            usa otro material. Autorizó {entry.otherMaterial.authorizedBy}:{" "}
                            {entry.otherMaterial.reason}
                        </>
                    )}
                    . El rollo pasa a <CoilStatusBadge status={entry.coilStatus} />
                </>
            )
        case "orderClosed":
            return (
                <>
                    Se cerró la orden <OrderLink order={entry.order} /> (
                    {subfolio(entry.order.subfolio)}):{" "}
                    {entry.steelFinished === null
                        ? "sin datos del cierre"
                        : entry.steelFinished
                          ? "termina acero Sí"
                          : `termina acero No, sobrante ${kg(entry.leftoverKg ?? 0)}`}
                    . El rollo pasa a <CoilStatusBadge status={entry.coilStatus} />
                </>
            )
        case "orderDeactivated":
            return (
                <>
                    Se dio de baja la orden <OrderLink order={entry.order} /> (
                    {subfolio(entry.order.subfolio)}){entry.reason ? `: “${entry.reason}”` : ""}. El
                    rollo vuelve a <CoilStatusBadge status={entry.coilStatus} />
                </>
            )
        case "coilDeactivated":
            return <>Se dio de baja el rollo{entry.reason ? `: “${entry.reason}”` : ""}</>
    }
}

// The coil's log, built from its orders, newest first
export default function CoilLogSection({ coil }: { coil: CoilDetail }) {
    return (
        <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-white p-6">
            <h2 className="text-lg font-bold">Bitácora</h2>
            <ol className="flex flex-col text-sm">
                {coil.log.map((entry, index) => (
                    <li
                        key={`${entry.event}-${index}`}
                        className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-2.5 last:border-b-0"
                    >
                        <span className="w-36 shrink-0 text-ink-soft tabular-nums">
                            {formatDateTime(entry.at)}
                        </span>
                        <span className="min-w-0 flex-[1_1_16rem] leading-relaxed">
                            {describe(entry)}
                        </span>
                        {entry.by && (
                            <span title={entry.by.name} className="max-w-44 truncate text-ink-soft">
                                {entry.by.name}
                            </span>
                        )}
                    </li>
                ))}
            </ol>
            <p className="text-[13px] text-ink-soft">
                De lo más nuevo a lo más viejo. Sale de las órdenes del rollo. Lo que se hizo antes
                de que la app tuviera usuarios no dice quién.
            </p>
        </section>
    )
}

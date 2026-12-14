import type { ReactNode } from "react"
import { Link } from "react-router"
import { expectedLeftoverKg, type OrderDetail } from "../types/order"
import { formatDateTime, formatNumber } from "../utils/format"
import { byPerson } from "../utils/person"
import CoilStatusBadge from "./CoilStatusBadge"

const kg = (value: number) => `${formatNumber(value, 2)} kg`

function Datum({
    label,
    note,
    children
}: {
    label: string
    note?: ReactNode
    children: ReactNode
}) {
    return (
        <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className="text-[15px] font-semibold tabular-nums">
                {children}
                {note && <span className="block text-xs font-normal text-ink-soft">{note}</span>}
            </dd>
        </div>
    )
}

// What a closed order said when it closed: its tips and tails, whether the steel ran out, the
// leftover against the expected one, and how it left its coil
export default function OrderClosingSection({ order }: { order: OrderDetail }) {
    const { coil } = order
    const used = (
        <Datum
            label="Acero usado"
            note={`${formatNumber(order.strokesUsed)} golpes × gross weight`}
        >
            {kg(order.steelUsedKg)}
        </Datum>
    )

    // An order closed before the app recorded closings has none of it
    if (order.steelFinished === null || order.closedAt === null) {
        return (
            <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
                <div>
                    <h2 className="text-lg font-bold">Cierre</h2>
                    <p className="text-sm text-ink-soft">
                        Se cerró antes de que la app registrara el cierre: no tiene puntas y colas
                        ni sobrante.
                    </p>
                </div>
                <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">{used}</dl>
            </section>
        )
    }

    const [closedDay, closedTime] = formatDateTime(order.closedAt).split(", ")
    const expected = Math.max(0, expectedLeftoverKg(order, order.tipsAndTailsKg))
    const coilLink = (
        <Link to={`/aceros/rollos/${coil.id}`} className="font-mono text-accent underline">
            {coil.folio}
        </Link>
    )

    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
                <div>
                    <h2 className="text-lg font-bold">Cierre</h2>
                    <p className="text-sm text-ink-soft">
                        Se cerró el {closedDay} a las {closedTime}
                        {byPerson(order.people.closedBy)}
                    </p>
                </div>
                <p className="text-sm leading-relaxed text-ink-soft">
                    {order.steelFinished ? (
                        <>
                            El rollo {coilLink} quedó <CoilStatusBadge status="consumed" />
                        </>
                    ) : (
                        <>
                            El rollo {coilLink} quedó <CoilStatusBadge status="partial" /> con{" "}
                            {kg(order.leftoverKg ?? 0)} para su orden{" "}
                            <span className="font-mono text-ink">
                                {coil.folio}.{order.coilSequence + 1}
                            </span>
                        </>
                    )}
                </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">
                <Datum label="Puntas y colas">
                    {order.tipsAndTailsKg === null ? (
                        <span className="font-normal text-ink-soft">No se registraron</span>
                    ) : (
                        kg(order.tipsAndTailsKg)
                    )}
                </Datum>
                <Datum label="Termina acero">{order.steelFinished ? "Sí" : "No"}</Datum>
                <Datum
                    label="Sobrante"
                    note={
                        order.steelFinished
                            ? "se acabó el rollo"
                            : `pesado · esperado ${kg(expected)}`
                    }
                >
                    {order.steelFinished ? "—" : kg(order.leftoverKg ?? 0)}
                </Datum>
                {used}
            </dl>
        </section>
    )
}

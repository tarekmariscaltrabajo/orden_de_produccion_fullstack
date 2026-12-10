import { Link, useLoaderData } from "react-router"
import Pagination from "../components/Pagination"
import type { partNumberTraceLoader } from "../loaders/traceabilityLoaders"
import { formatDay, formatNumber } from "../utils/format"
import { traceLink } from "../utils/trace"

const linkClass = "text-accent underline-offset-2 hover:underline"

// The lots a part number came out of: the open orders first, which are still making it, then
// the newest. A deactivated order made nothing and is left out
export default function PartNumberTrace() {
    const { data, meta } = useLoaderData<typeof partNumberTraceLoader>()
    const { partNumber, orders } = data

    return (
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-bold">
                        <span className="font-mono">{partNumber.code}</span> · de qué lotes salió
                    </h2>
                    <p className="text-sm text-ink-soft">{partNumber.name}</p>
                </div>
                <Link
                    to={`/producto-terminado/${partNumber.id}`}
                    className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                >
                    Ver su existencia
                </Link>
            </div>

            {orders.length === 0 ? (
                <p className="rounded-lg border border-line bg-page p-4 text-sm text-ink-soft">
                    Ninguna orden lo ha hecho todavía.
                </p>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-line">
                    <table className="w-full min-w-160 text-sm whitespace-nowrap">
                        <thead>
                            <tr className="bg-page text-left text-xs text-ink-soft">
                                <th className="px-3 py-2.5 font-semibold">Entró</th>
                                <th className="px-3 py-2.5 font-semibold">Lote</th>
                                <th className="px-3 py-2.5 font-semibold">Orden</th>
                                <th className="px-3 py-2.5 font-semibold">Rollo</th>
                                <th className="px-3 py-2.5 text-right font-semibold">Piezas</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map(({ id, pieces, enteredPieces, enteredDay, order }) => {
                                const isOpen = order.status === "open"
                                return (
                                    <tr
                                        key={id}
                                        className={`border-t border-line ${isOpen ? "bg-warning-bg" : ""}`}
                                    >
                                        <td className="px-3 py-2.5">
                                            {isOpen
                                                ? "En proceso"
                                                : enteredDay
                                                  ? formatDay(enteredDay)
                                                  : "—"}
                                        </td>
                                        <td className="px-3 py-2.5 font-mono">
                                            <Link
                                                to={traceLink(`ordenes/${order.id}`, order.lot)}
                                                className={linkClass}
                                            >
                                                {order.lot}
                                            </Link>
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <Link to={`/ordenes/${order.id}`} className={linkClass}>
                                                {order.number}
                                            </Link>{" "}
                                            <span className="text-ink-soft">
                                                · prensa {order.pressNumber}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5 font-mono">
                                            <Link
                                                to={traceLink(
                                                    `rollos/${order.coil.id}`,
                                                    order.coil.folio
                                                )}
                                                className={linkClass}
                                            >
                                                {order.subfolio}
                                            </Link>
                                        </td>
                                        <td
                                            className={`px-3 py-2.5 text-right tabular-nums ${isOpen ? "text-warning-text" : "font-semibold"}`}
                                        >
                                            {formatNumber(enteredPieces ?? pieces)}
                                            {isOpen && " · abierta"}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <Pagination meta={meta} noun="órdenes" />
            <p className="text-xs text-ink-soft">
                Una orden abierta sale en ámbar con lo capturado: entra a existencia al cerrarse.
            </p>
        </section>
    )
}

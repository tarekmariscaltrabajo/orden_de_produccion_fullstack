import { useCallback, useState, type ReactNode } from "react"
import { Link, useLoaderData } from "react-router"
import CatalogLink from "../components/CatalogLink"
import { useCan } from "../hooks/useCan"
import type { MovementKindToRecord } from "../actions/finishedProductActions"
import MovementDialog from "../components/MovementDialog"
import type { finishedProductLoader } from "../loaders/finishedProductLoaders"
import { movementKindLabels, type Movement, type MovementKind } from "../types/finishedProduct"
import { positionLabels } from "../types/partNumber"
import { traceLink } from "../utils/trace"
import { LinkIcon } from "@heroicons/react/24/outline"
import { formatDay, formatNumber } from "../utils/format"

function Figure({
    label,
    note,
    children
}: {
    label: string
    note: ReactNode
    children: ReactNode
}) {
    return (
        <div className="flex min-w-0 flex-[1_1_10rem] flex-col gap-1">
            <p className="text-sm text-ink-soft">{label}</p>
            <p className="text-[26px] font-bold tabular-nums">{children}</p>
            <p className="text-[13px] text-ink-soft">{note}</p>
        </div>
    )
}

const kindClasses: Record<MovementKind, string> = {
    production: "bg-success-bg text-success",
    exit: "bg-warning-bg text-warning-text",
    adjustment: "bg-neutral-bg text-neutral"
}

// What a movement was: the order it came from, the exit's reference or the adjustment's reason
function detailOf(movement: Movement) {
    if (movement.order) {
        return (
            <>
                Cierre de la orden{" "}
                <Link
                    to={`/ordenes/${movement.order.id}`}
                    className="font-semibold text-accent underline"
                >
                    {movement.order.number}
                </Link>{" "}
                <span className="font-mono text-ink-soft">{movement.order.subfolio}</span>
            </>
        )
    }
    return movement.reference ?? movement.reason ?? ""
}

const signed = (value: number) =>
    value > 0 ? `+${formatNumber(value)}` : value < 0 ? `−${formatNumber(-value)}` : "0"

// A part number's finished product: its stock, where it came from and where it went
export default function FinishedProductDetail() {
    const product = useLoaderData<typeof finishedProductLoader>()
    const can = useCan()
    const [dialog, setDialog] = useState<MovementKindToRecord | null>(null)
    const closeDialog = useCallback(() => setDialog(null), [])
    const { totals, movements, openOrders } = product
    const count = (kind: MovementKind) =>
        movements.filter((movement) => movement.kind === kind).length
    const closedOrders = count("production")
    const exits = count("exit")
    const adjustments = count("adjustment")
    const openPieces = openOrders.reduce((sum, order) => sum + order.pieces, 0)

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-sm text-ink-soft">
                        <Link to="/producto-terminado" className="underline">
                            Producto terminado
                        </Link>{" "}
                        › {product.code}
                    </p>
                    <h1 className="text-3xl font-bold break-all">
                        <span className="font-mono">{product.code}</span>
                    </h1>
                    <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                        <span>{product.name}</span>
                        {product.die ? (
                            <>
                                ·
                                <CatalogLink
                                    to={`/catalogos/troqueles/${product.die.id}/editar`}
                                    className="font-mono"
                                >
                                    {product.die.name}
                                </CatalogLink>
                                {product.position && (
                                    <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-bold text-accent">
                                        {positionLabels[product.position]}
                                    </span>
                                )}
                            </>
                        ) : (
                            <span>· Sin troquel</span>
                        )}
                        {!product.isActive && <span>· inactivo</span>}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                    <Link
                        to={traceLink(`numeros-de-parte/${product.id}`, product.code)}
                        className="btn-secondary flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        <LinkIcon
                            className="size-4.5 text-accent"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        De qué lotes salió
                    </Link>
                    {can("adjust_stock") && (
                        <button
                            type="button"
                            onClick={() => setDialog("adjustment")}
                            className="btn-secondary flex h-11 cursor-pointer items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            Ajustar existencia
                        </button>
                    )}
                    {can("record_exits") && (
                        <button
                            type="button"
                            onClick={() => setDialog("exit")}
                            disabled={product.stockPieces === 0}
                            title={product.stockPieces === 0 ? "No hay existencia" : undefined}
                            className="btn-primary flex h-11 cursor-pointer items-center rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Registrar salida
                        </button>
                    )}
                </div>
            </div>

            <section className="flex flex-wrap gap-5 rounded-xl border border-line bg-white p-6">
                <Figure label="Existencia" note="en el almacén">
                    <span className="text-accent">{formatNumber(product.stockPieces)}</span>{" "}
                    <span className="text-[15px] font-medium text-ink-soft">piezas</span>
                </Figure>
                <Figure
                    label="Entró por producción"
                    note={`${closedOrders} ${closedOrders === 1 ? "orden cerrada" : "órdenes cerradas"}`}
                >
                    {formatNumber(totals.production)}
                </Figure>
                <Figure label="Salió" note={`${exits} ${exits === 1 ? "salida" : "salidas"}`}>
                    {formatNumber(totals.exits)}
                </Figure>
                <Figure
                    label="Ajustes"
                    note={`${adjustments} ${adjustments === 1 ? "ajuste" : "ajustes"}`}
                >
                    {signed(totals.adjustments)}
                </Figure>
                <Figure
                    label="En órdenes abiertas"
                    note={
                        openOrders.length === 0 ? (
                            "ninguna orden abierta"
                        ) : (
                            <>
                                {openOrders.map((order, i) => (
                                    <span key={order.id}>
                                        {i > 0 && ", "}
                                        <Link
                                            to={`/ordenes/${order.id}`}
                                            className="font-semibold text-accent underline"
                                        >
                                            {order.number}
                                        </Link>
                                    </span>
                                ))}
                                : entra al cerrarla
                            </>
                        )
                    }
                >
                    {formatNumber(openPieces)}
                </Figure>
            </section>

            <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold">Movimientos</h2>
                    <p className="text-sm text-ink-soft">
                        De lo más nuevo a lo más viejo · no se editan: un error se corrige con un
                        ajuste
                    </p>
                </div>
                {movements.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line-strong bg-page px-4 py-6 text-center text-sm text-ink-soft">
                        Todavía no tiene movimientos. Entra producción al cerrar sus órdenes; la
                        existencia de antes se captura con un ajuste.
                    </p>
                ) : (
                    <div className="overflow-x-auto rounded-lg border border-line">
                        <table className="w-full min-w-160 text-sm">
                            <thead>
                                <tr className="bg-page text-left text-xs text-ink-soft">
                                    <th className="border-b border-line px-3 py-2.5 font-semibold">
                                        Fecha
                                    </th>
                                    <th className="border-b border-line px-3 py-2.5 font-semibold">
                                        Movimiento
                                    </th>
                                    <th className="border-b border-line px-3 py-2.5 font-semibold">
                                        Detalle
                                    </th>
                                    <th className="border-b border-line px-3 py-2.5 font-semibold">
                                        Quién
                                    </th>
                                    <th className="border-b border-line px-3 py-2.5 text-right font-semibold">
                                        Entrada
                                    </th>
                                    <th className="border-b border-line px-3 py-2.5 text-right font-semibold">
                                        Salida
                                    </th>
                                    <th className="border-b border-line px-3 py-2.5 text-right font-semibold">
                                        Existencia
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {movements.map((movement) => (
                                    <tr
                                        key={movement.id}
                                        className="border-b border-line last:border-b-0"
                                    >
                                        <td className="px-3 py-2.5 whitespace-nowrap text-ink-soft tabular-nums">
                                            {formatDay(movement.day)}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${kindClasses[movement.kind]}`}
                                            >
                                                {movementKindLabels[movement.kind]}
                                            </span>
                                        </td>
                                        <td className="max-w-80 px-3 py-2.5 break-words">
                                            {detailOf(movement)}
                                        </td>
                                        <td
                                            title={movement.by?.name}
                                            className="max-w-40 truncate px-3 py-2.5 text-ink-soft"
                                        >
                                            {movement.by?.name ?? "—"}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-semibold text-success tabular-nums">
                                            {movement.quantity > 0 &&
                                                `+${formatNumber(movement.quantity)}`}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-semibold text-error tabular-nums">
                                            {movement.quantity < 0 &&
                                                `−${formatNumber(-movement.quantity)}`}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                                            {formatNumber(movement.stockAfter)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <MovementDialog
                kind={dialog ?? "exit"}
                partNumber={product}
                open={dialog !== null}
                onClose={closeDialog}
            />
        </section>
    )
}

import { Link, useLoaderData } from "react-router"
import CoilStatusBadge from "../components/CoilStatusBadge"
import CoilOrderList from "../components/trace/CoilOrderList"
import type { coilTraceLoader } from "../loaders/traceabilityLoaders"
import { formatNumber } from "../utils/format"
import { traceLink } from "../utils/trace"

// Everything a coil made: its supplier and invoice, then each subfolio with its order and lot
export default function CoilTrace() {
    const { coil, orders } = useLoaderData<typeof coilTraceLoader>()

    return (
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                    {coil.supplier ? (
                        <span className="font-bold">{coil.supplier.name}</span>
                    ) : (
                        <span className="font-semibold text-warning-text">Sin proveedor</span>
                    )}
                    <span className="text-ink-soft">· factura</span>
                    <Link
                        to={traceLink("facturas", coil.invoice)}
                        className="font-semibold text-accent underline-offset-2 hover:underline"
                    >
                        {coil.invoice}
                    </Link>
                    <span aria-hidden="true" className="text-ink-soft">
                        →
                    </span>
                    <h2 className="text-lg font-bold">
                        Rollo <span className="font-mono">{coil.folio}</span>
                    </h2>
                    <CoilStatusBadge status={coil.status} />
                </div>
                <Link
                    to={`/aceros/rollos/${coil.id}`}
                    className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                >
                    Ver el rollo
                </Link>
            </div>
            <p className="text-sm text-ink-soft">
                <span className="font-mono">{coil.material.code}</span> · rollo {coil.coilNumber} ·{" "}
                {formatNumber(coil.weightKg, 2)} kg
            </p>

            {orders.length === 0 ? (
                <p className="rounded-lg border border-line bg-page p-4 text-sm text-ink-soft">
                    Todavía no corre en ninguna orden.
                </p>
            ) : (
                <>
                    <CoilOrderList orders={orders} />
                    <p className="text-xs text-ink-soft">
                        Un rollo se abre en sus subfolios: cada uno es una orden con su lote. Cada
                        orden lleva a su propia cadena.
                    </p>
                </>
            )}
        </section>
    )
}

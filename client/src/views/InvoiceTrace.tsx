import { Link, useLoaderData } from "react-router"
import CoilStatusBadge from "../components/CoilStatusBadge"
import type { invoiceTraceLoader } from "../loaders/traceabilityLoaders"
import type { InvoiceCoil } from "../types/traceability"
import { formatNumber } from "../utils/format"
import { traceLink } from "../utils/trace"

// The coils of an invoice. Two suppliers may use the same invoice number: each goes apart
export default function InvoiceTrace() {
    const { invoice, coils } = useLoaderData<typeof invoiceTraceLoader>()
    const groups = new Map<string, InvoiceCoil[]>()
    for (const coil of coils) {
        const key = coil.supplier?.name ?? ""
        groups.set(key, [...(groups.get(key) ?? []), coil])
    }

    return (
        <div className="flex flex-col gap-5">
            {[...groups].map(([supplier, group]) => (
                <section
                    key={supplier}
                    className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5"
                >
                    <h2 className="text-lg font-bold">
                        Factura <span className="font-mono">{group[0].invoice}</span> ·{" "}
                        {supplier || <span className="text-warning-text">Sin proveedor</span>} ·{" "}
                        {group.length} {group.length === 1 ? "rollo" : "rollos"}
                    </h2>
                    <ul className="flex flex-col rounded-lg border border-line text-sm">
                        {group.map((coil) => (
                            <li
                                key={coil.id}
                                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-3.5 py-3 last:border-b-0"
                            >
                                <Link
                                    to={traceLink(`rollos/${coil.id}`, coil.folio)}
                                    className="w-16 font-mono font-semibold text-accent underline-offset-2 hover:underline"
                                >
                                    {coil.folio}
                                </Link>
                                <span className="font-mono">{coil.material.code}</span>
                                <span className="flex-1 text-ink-soft">
                                    {formatNumber(coil.weightKg, 2)} kg ·{" "}
                                    {coil.orderCount === 0
                                        ? "sin órdenes"
                                        : `${coil.orderCount} ${coil.orderCount === 1 ? "orden" : "órdenes"}`}
                                </span>
                                <CoilStatusBadge status={coil.status} />
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
            <p className="text-xs text-ink-soft">
                Si se reclama una tanda de «{invoice}», aquí están todos sus rollos, y cada uno abre
                su cadena.
            </p>
        </div>
    )
}

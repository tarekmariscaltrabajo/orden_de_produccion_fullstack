import { useCallback, useState, type ReactNode } from "react"
import {
    ArrowUturnLeftIcon,
    ArchiveBoxXMarkIcon,
    LinkIcon,
    PencilSquareIcon
} from "@heroicons/react/24/outline"
import { Link, useFetcher, useLoaderData } from "react-router"
import { useCan } from "../hooks/useCan"
import type { coilStatusAction } from "../actions/coilActions"
import CoilStatusBadge from "../components/CoilStatusBadge"
import DeactivateCoilDialog from "../components/DeactivateCoilDialog"
import FieldError from "../components/FieldError"
import type { coilLoader } from "../loaders/coilLoaders"
import CoilConsumptionsSection from "../components/CoilConsumptionsSection"
import CoilLogSection from "../components/CoilLogSection"
import CoilNextOrderSection from "../components/CoilNextOrderSection"
import CoilWeightSection from "../components/CoilWeightSection"
import { formatDateTime, formatGrossWeight, formatMeasure, formatNumber } from "../utils/format"
import { byPerson } from "../utils/person"

function Card({ children }: { children: ReactNode }) {
    return (
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-6">
            {children}
        </section>
    )
}

function CardTitle({ title, aside }: { title: string; aside?: string }) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{title}</h2>
            {aside && <p className="text-sm text-ink-soft">{aside}</p>}
        </div>
    )
}

function Datum({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className="truncate text-sm font-semibold">{children}</dd>
        </div>
    )
}

// Only a coil nobody is using can be taken out, the same rule the API applies
const canDeactivate = (status: string) => status === "available" || status === "partial"

// A coil with what its orders say: its weight, data, consumptions, next order and log
export default function CoilDetail() {
    const coil = useLoaderData<typeof coilLoader>()
    const can = useCan()
    const reactivator = useFetcher<typeof coilStatusAction>()
    const [isDeactivateOpen, setIsDeactivateOpen] = useState(false)
    const closeDeactivate = useCallback(() => setIsDeactivateOpen(false), [])
    const isInactive = coil.status === "inactive"
    const reactivateConflict =
        reactivator.data && "conflict" in reactivator.data ? reactivator.data.conflict : undefined

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-soft">
                        <Link to="/aceros/rollos" className="underline">
                            Aceros
                        </Link>{" "}
                        › Rollo {coil.folio}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-3xl font-bold">
                            Rollo <span className="font-mono">{coil.folio}</span>
                        </h1>
                        <CoilStatusBadge status={coil.status} />
                    </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                    <div className="flex flex-wrap justify-end gap-2.5">
                        <Link
                            to={`/trazabilidad/rollos/${coil.id}`}
                            className="btn-secondary flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            <LinkIcon
                                className="size-4.5 text-accent"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                            Ver trazabilidad
                        </Link>
                        {can("manage_coils") && (
                            <Link
                                to={`/aceros/rollos/${coil.id}/editar`}
                                className="btn-secondary flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                            >
                                <PencilSquareIcon
                                    className="size-4.5 text-accent"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Editar
                            </Link>
                        )}
                        {!can("deactivate") ? null : isInactive ? (
                            <reactivator.Form method="post">
                                <button
                                    type="submit"
                                    name="intent"
                                    value="reactivate"
                                    disabled={reactivator.state !== "idle"}
                                    className="btn-secondary flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <ArrowUturnLeftIcon
                                        className="size-4.5 text-success"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                    Reactivar
                                </button>
                            </reactivator.Form>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setIsDeactivateOpen(true)}
                                disabled={!canDeactivate(coil.status)}
                                title={
                                    canDeactivate(coil.status)
                                        ? undefined
                                        : "Solo se puede dar de baja un rollo disponible o parcial"
                                }
                                className="btn-secondary flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <ArchiveBoxXMarkIcon
                                    className="size-4.5 text-warning"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Dar de baja
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <FieldError
                id="reactivate-conflict"
                messages={reactivateConflict ? [reactivateConflict] : undefined}
            />

            {isInactive && (
                <div className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-sm text-warning-text">
                    <p className="font-semibold">
                        Dado de baja{byPerson(coil.people.deactivatedBy)}
                    </p>
                    <p>{coil.inactiveReason}</p>
                </div>
            )}

            <CoilWeightSection coil={coil} />

            <Card>
                <CardTitle
                    title="Datos del rollo"
                    aside={
                        !can("manage_coils")
                            ? undefined
                            : coil.orderCount === 0
                              ? "Sin órdenes: se puede corregir todo menos el avance"
                              : "Con órdenes: solo proveedor, factura, número de rollo y observaciones"
                    }
                />
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-6 gap-y-4">
                    <Datum label="Material">
                        <span className="font-mono" title={coil.material.code}>
                            {coil.material.code}
                        </span>
                    </Datum>
                    <Datum label="Proveedor">
                        {coil.supplier ? (
                            <span title={coil.supplier.name}>{coil.supplier.name}</span>
                        ) : (
                            <span className="font-normal text-warning-text">
                                Sin proveedor
                                {can("manage_coils") && (
                                    <>
                                        {" · "}
                                        <Link
                                            to={`/aceros/rollos/${coil.id}/editar`}
                                            className="font-semibold text-accent underline-offset-2 hover:underline"
                                        >
                                            Agregar
                                        </Link>
                                    </>
                                )}
                            </span>
                        )}
                    </Datum>
                    <Datum label="Factura">
                        <span title={coil.invoice}>{coil.invoice}</span>
                    </Datum>
                    <Datum label="Número de rollo">
                        <span title={coil.coilNumber}>{coil.coilNumber}</span>
                    </Datum>
                    <Datum label="Ancho · espesor · avance">
                        <span className="tabular-nums">
                            {formatMeasure(coil.widthMm)} · {formatMeasure(coil.thicknessMm)} ·{" "}
                            {formatMeasure(coil.feedMm)} mm
                        </span>
                    </Datum>
                    <Datum label="Gross weight">
                        <span className="font-mono">{formatGrossWeight(coil.grossWeightKg)}</span>{" "}
                        kg por golpe
                    </Datum>
                    <Datum label="Scrap">{formatNumber(coil.scrapPercent, 2)} %</Datum>
                    <Datum label="Registrado">
                        {formatDateTime(coil.createdAt)}
                        {coil.people.createdBy && (
                            <span
                                title={coil.people.createdBy.name}
                                className="block truncate text-xs font-normal text-ink-soft"
                            >
                                por {coil.people.createdBy.name}
                            </span>
                        )}
                    </Datum>
                    {coil.people.editedBy && (
                        <Datum label="Último cambio a sus datos">
                            <span title={coil.people.editedBy.name}>
                                {coil.people.editedBy.name}
                            </span>
                        </Datum>
                    )}
                </dl>
                {coil.notes && (
                    <div className="flex flex-col gap-0.5 border-t border-line pt-4">
                        <p className="text-xs text-ink-soft">Observaciones</p>
                        <p className="text-sm whitespace-pre-line">{coil.notes}</p>
                    </div>
                )}
            </Card>

            <CoilConsumptionsSection coil={coil} />

            <CoilNextOrderSection coil={coil} />

            <CoilLogSection coil={coil} />

            <DeactivateCoilDialog
                folio={coil.folio}
                open={isDeactivateOpen}
                onClose={closeDeactivate}
            />
        </section>
    )
}

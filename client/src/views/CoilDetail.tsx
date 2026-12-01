import { useCallback, useState, type ReactNode } from "react"
import {
    ArrowUturnLeftIcon,
    ArchiveBoxXMarkIcon,
    PencilSquareIcon
} from "@heroicons/react/24/outline"
import { Link, useFetcher, useLoaderData } from "react-router"
import type { coilStatusAction } from "../actions/coilActions"
import CoilStatusBadge from "../components/CoilStatusBadge"
import DeactivateCoilDialog from "../components/DeactivateCoilDialog"
import FieldError from "../components/FieldError"
import type { coilLoader } from "../loaders/coilLoaders"
import { formatDateTime, formatGrossWeight, formatMeasure, formatNumber } from "../utils/format"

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

export default function CoilDetail() {
    const coil = useLoaderData<typeof coilLoader>()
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
                <div className="flex flex-wrap gap-2.5">
                    <Link
                        to={`/aceros/rollos/${coil.id}/editar`}
                        className="flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        <PencilSquareIcon
                            className="size-4.5 text-accent"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        Editar
                    </Link>
                    {isInactive ? (
                        <reactivator.Form method="post">
                            <button
                                type="submit"
                                name="intent"
                                value="reactivate"
                                disabled={reactivator.state !== "idle"}
                                className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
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
                            className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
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

            <FieldError
                id="reactivate-conflict"
                messages={reactivateConflict ? [reactivateConflict] : undefined}
            />

            {isInactive && (
                <div className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-sm text-warning-text">
                    <p className="font-semibold">Dado de baja</p>
                    <p>{coil.inactiveReason}</p>
                </div>
            )}

            {/* The gross weight card is wider: with its 10 decimals, 7065.0000000000 kg fits */}
            <div className="grid gap-4 md:grid-cols-[1fr_1.3fr_1fr]">
                <div className="rounded-xl border border-line bg-white p-5">
                    <p className="text-xs text-ink-soft">Peso del rollo</p>
                    <p className="text-2xl font-bold tabular-nums">
                        <span className="break-all">{formatNumber(coil.weightKg, 2)}</span>{" "}
                        <span className="text-sm font-medium text-ink-soft">kg</span>
                    </p>
                </div>
                <div className="rounded-xl border border-line bg-white p-5">
                    <p className="text-xs text-ink-soft">Gross weight</p>
                    <p className="font-mono text-2xl font-bold">
                        <span className="break-all">{formatGrossWeight(coil.grossWeightKg)}</span>{" "}
                        <span className="font-sans text-sm font-medium whitespace-nowrap text-ink-soft">
                            kg por golpe
                        </span>
                    </p>
                </div>
                <div className="rounded-xl border border-line bg-white p-5">
                    <p className="text-xs text-ink-soft">Golpes posibles</p>
                    <p className="text-2xl font-bold break-all tabular-nums">
                        {formatNumber(coil.strokes)}
                    </p>
                </div>
            </div>

            <div className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
                <h2 className="text-lg font-bold">Datos del rollo</h2>
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-x-6 gap-y-4">
                    <Datum label="Material">
                        <span className="font-mono" title={coil.material.code}>
                            {coil.material.code}
                        </span>
                    </Datum>
                    <Datum label="Factura">{coil.invoice}</Datum>
                    <Datum label="Número de rollo">{coil.coilNumber}</Datum>
                    <Datum label="Ancho · espesor · avance">
                        <span className="tabular-nums">
                            {formatMeasure(coil.widthMm)} · {formatMeasure(coil.thicknessMm)} ·{" "}
                            {formatMeasure(coil.feedMm)} mm
                        </span>
                    </Datum>
                    <Datum label="Scrap">{formatNumber(coil.scrapPercent, 2)} %</Datum>
                    <Datum label="Registrado">{formatDateTime(coil.createdAt)}</Datum>
                </dl>
                {coil.notes && (
                    <div className="flex flex-col gap-0.5 border-t border-line pt-4">
                        <p className="text-xs text-ink-soft">Observaciones</p>
                        <p className="text-sm whitespace-pre-line">{coil.notes}</p>
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
                <h2 className="text-lg font-bold">Consumos</h2>
                <p className="rounded-lg bg-page p-5 text-sm text-ink-soft">
                    Este rollo todavía no se ha usado en ninguna orden. Cuando se asigne a una, aquí
                    aparecerán sus subfolios: {coil.folio}.0, {coil.folio}.1…
                </p>
            </div>

            <DeactivateCoilDialog
                folio={coil.folio}
                open={isDeactivateOpen}
                onClose={closeDeactivate}
            />
        </section>
    )
}

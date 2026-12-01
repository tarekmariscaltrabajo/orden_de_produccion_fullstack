import { useCallback, useState, type ReactNode } from "react"
import {
    ArrowUturnLeftIcon,
    ArchiveBoxXMarkIcon,
    ClipboardDocumentListIcon,
    LinkIcon,
    PencilSquareIcon
} from "@heroicons/react/24/outline"
import { Link, useFetcher, useLoaderData } from "react-router"
import type { coilStatusAction } from "../actions/coilActions"
import CoilStatusBadge from "../components/CoilStatusBadge"
import DeactivateCoilDialog from "../components/DeactivateCoilDialog"
import FieldError from "../components/FieldError"
import type { coilLoader } from "../loaders/coilLoaders"
import { formatDateTime, formatGrossWeight, formatMeasure, formatNumber } from "../utils/format"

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

function Figure({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm text-ink-soft">{label}</p>
            <p className="text-[26px] font-bold break-all tabular-nums">{children}</p>
        </div>
    )
}

function Step({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
    return (
        <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-line bg-page px-3.5 py-3">
            <p className="text-xs text-ink-soft">{label}</p>
            <p className="text-lg font-bold break-all tabular-nums">{value}</p>
            {note && <p className="text-xs text-ink-soft">{note}</p>}
        </div>
    )
}

const kg = <span className="text-[15px] font-medium text-ink-soft">kg</span>

// Only a coil nobody is using can be taken out, the same rule the API applies
const canDeactivate = (status: string) => status === "available" || status === "partial"

// Until there are orders, no steel has been taken out of any coil: what is available is what
// was received, and the first order gets sub-folio .0
export default function CoilDetail() {
    const coil = useLoaderData<typeof coilLoader>()
    const reactivator = useFetcher<typeof coilStatusAction>()
    const [isDeactivateOpen, setIsDeactivateOpen] = useState(false)
    const closeDeactivate = useCallback(() => setIsDeactivateOpen(false), [])
    const isInactive = coil.status === "inactive"
    const reactivateConflict =
        reactivator.data && "conflict" in reactivator.data ? reactivator.data.conflict : undefined
    const weight = formatNumber(coil.weightKg, 2)
    const firstSubFolio = `${coil.folio}.0`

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
                        <button
                            type="button"
                            disabled
                            aria-describedby="no-traceability"
                            className="flex h-11 cursor-not-allowed items-center gap-2 rounded-lg border border-line bg-page px-4 text-sm font-semibold text-ink-soft"
                        >
                            <LinkIcon className="size-4.5" strokeWidth={2} aria-hidden="true" />
                            Ver trazabilidad
                        </button>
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
                    <p id="no-traceability" className="text-xs text-ink-soft">
                        Sin trazabilidad todavía: el rollo no tiene órdenes
                    </p>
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

            <Card>
                <CardTitle title="Peso del rollo" />
                <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
                    <Figure label="Recibido">
                        {weight} {kg}
                    </Figure>
                    <Figure label="Disponible">
                        <span className="text-accent">{weight}</span> {kg}
                    </Figure>
                    <Figure label="Primer subfolio">
                        <span className="font-mono">{firstSubFolio}</span>
                    </Figure>
                </div>
                <div
                    role="img"
                    aria-label="Del peso recibido: 100 % disponible, todavía no se ha sacado acero"
                    className="h-5 rounded-md bg-stock"
                />
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                    <span className="flex items-center gap-2">
                        <span className="size-3 rounded-[3px] border border-stock-line bg-stock" />
                        Disponible {weight} kg · 100 %
                    </span>
                    <span className="text-ink-soft">
                        Todavía no se ha sacado acero: en piezas, puntas y colas y diferencia
                        aparecen con la primera orden.
                    </span>
                </div>
            </Card>

            <Card>
                <CardTitle
                    title="Datos del rollo"
                    aside="Sin órdenes: se puede corregir todo menos el avance"
                />
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-6 gap-y-4">
                    <Datum label="Material">
                        <span className="font-mono" title={coil.material.code}>
                            {coil.material.code}
                        </span>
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
                    <Datum label="Registrado">{formatDateTime(coil.createdAt)}</Datum>
                </dl>
                {coil.notes && (
                    <div className="flex flex-col gap-0.5 border-t border-line pt-4">
                        <p className="text-xs text-ink-soft">Observaciones</p>
                        <p className="text-sm whitespace-pre-line">{coil.notes}</p>
                    </div>
                )}
            </Card>

            <Card>
                <CardTitle title="Consumos" aside="Un consumo por orden" />
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong bg-page px-5 py-7 text-center">
                    <ClipboardDocumentListIcon
                        className="size-7 text-ink-soft"
                        strokeWidth={1.5}
                        aria-hidden="true"
                    />
                    <p className="font-semibold">
                        Este rollo todavía no se ha usado en ninguna orden
                    </p>
                    <p className="max-w-lg text-sm text-ink-soft">
                        Cuando se asigne a la primera, aquí aparece el subfolio{" "}
                        <span className="font-mono font-semibold text-ink">{firstSubFolio}</span>{" "}
                        con un peso de inicio de {weight} kg, y después sus golpes, piezas, puntas y
                        colas y sobrante.
                    </p>
                </div>
            </Card>

            <Card>
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-bold">
                        Meta si se usa en la primera orden ({firstSubFolio})
                    </h2>
                    <p className="text-sm text-ink-soft">
                        Las piezas dependen del troquel, que se elige al crear la orden. Después el
                        rollo siempre va con ese troquel.
                    </p>
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
                    <Step label="Peso inicio" value={`${weight} kg`} note="el rollo completo" />
                    <Step
                        label="Scrap del rollo"
                        value={`${formatNumber(coil.scrapPercent, 2)} %`}
                        note="incluye puntas y colas"
                    />
                    <Step
                        label="÷ Gross weight"
                        value={
                            <span className="font-mono">
                                {formatGrossWeight(coil.grossWeightKg)}
                            </span>
                        }
                    />
                    <Step
                        label="= Golpes posibles"
                        value={formatNumber(coil.strokes)}
                        note="redondeado hacia abajo"
                    />
                    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-dashed border-stock-line bg-accent-soft px-3.5 py-3">
                        <p className="text-xs font-semibold text-accent">Piezas esperadas</p>
                        <p className="text-lg font-bold text-ink-soft">—</p>
                        <p className="text-xs">al elegir el troquel en la orden</p>
                    </div>
                </div>
            </Card>

            <Card>
                <h2 className="text-lg font-bold">Bitácora</h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span className="w-36 text-ink-soft">{formatDateTime(coil.createdAt)}</span>
                    <span>Se registró el rollo con {weight} kg</span>
                </div>
                <p className="text-sm text-ink-soft">
                    Aquí se irán sumando las órdenes que lo usen, sus cierres y los cambios de
                    estado.
                </p>
            </Card>

            <DeactivateCoilDialog
                folio={coil.folio}
                open={isDeactivateOpen}
                onClose={closeDeactivate}
            />
        </section>
    )
}

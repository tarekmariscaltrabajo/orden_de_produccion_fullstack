import { useCallback, useState, type ReactNode } from "react"
import { ArchiveBoxXMarkIcon, CheckIcon, LinkIcon, PlusIcon } from "@heroicons/react/24/outline"
import { Link, useLoaderData } from "react-router"
import CatalogLink from "../components/CatalogLink"
import { useCan } from "../hooks/useCan"
import CloseOrderDialog from "../components/CloseOrderDialog"
import DeactivateOrderDialog from "../components/DeactivateOrderDialog"
import OrderClosingSection from "../components/OrderClosingSection"
import OrderHourDialog from "../components/OrderHourDialog"
import OrderHoursSection from "../components/OrderHoursSection"
import OrderStatusBadge from "../components/OrderStatusBadge"
import type { orderLoader } from "../loaders/orderLoaders"
import { centerPieces, dieType } from "../types/die"
import type { OrderHour } from "../types/order"
import { positionLabels } from "../types/partNumber"
import { byPerson } from "../utils/person"
import { traceLink } from "../utils/trace"
import { formatDateTime, formatDay, formatGrossWeight, formatNumber } from "../utils/format"

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
            <div>
                <h2 className="text-lg font-bold">{title}</h2>
                {hint && <p className="text-sm text-ink-soft">{hint}</p>}
            </div>
            {children}
        </section>
    )
}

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
                <span className="block truncate">{children}</span>
                {note && <span className="block text-xs font-normal text-ink-soft">{note}</span>}
            </dd>
        </div>
    )
}

// One part of the lot, with what it is under it
function LotPart({ value, label }: { value: string; label: string }) {
    return (
        <span className="flex flex-col items-center gap-1">
            <span className="rounded-lg bg-page px-2 py-1 font-mono text-[22px] font-semibold sm:px-2.5 sm:py-1.5 sm:text-[26px]">
                {value}
            </span>
            <span className="text-xs text-ink-soft">{label}</span>
        </span>
    )
}

const julianOf = (lot: string) => Number(lot.slice(0, 3))

export default function OrderDetail() {
    const order = useLoaderData<typeof orderLoader>()
    const can = useCan()
    const [isDeactivateOpen, setIsDeactivateOpen] = useState(false)
    const closeDeactivate = useCallback(() => setIsDeactivateOpen(false), [])
    // The hour dialog: closed, capturing a new hour, or correcting one
    const [hourDialog, setHourDialog] = useState<{ hour?: OrderHour } | null>(null)
    const closeHourDialog = useCallback(() => setHourDialog(null), [])
    const [isCloseOpen, setIsCloseOpen] = useState(false)
    const closeCloseDialog = useCallback(() => setIsCloseOpen(false), [])
    const isOpen = order.status === "open"
    const allHoursTaken = order.hours.length >= 24
    // An order closes with at least one hour
    const canClose = order.hours.length > 0
    const [createdDay, createdTime] = formatDateTime(order.createdAt).split(", ")
    const [inactiveDay, inactiveTime] = formatDateTime(order.updatedAt).split(", ")
    const { die, coil, lot, people } = order

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-soft">
                        <Link to="/ordenes" className="underline">
                            Órdenes
                        </Link>{" "}
                        › Orden {order.number}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-3xl font-bold">
                            Orden <span className="font-mono">{order.number}</span>
                        </h1>
                        <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="text-sm text-ink-soft">
                        Creada el {createdDay} a las {createdTime}
                        {byPerson(people.createdBy)}
                    </p>
                </div>
                {isOpen && (
                    <div className="flex flex-col items-end gap-1.5">
                        <div className="flex flex-wrap justify-end gap-2.5">
                            {can("capture_hours") && (
                                <button
                                    type="button"
                                    onClick={() => setHourDialog({})}
                                    disabled={allHoursTaken}
                                    title={
                                        allHoursTaken ? "La orden ya tiene las 24 horas" : undefined
                                    }
                                    className="btn-primary flex h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <PlusIcon
                                        className="size-4.5"
                                        strokeWidth={2.4}
                                        aria-hidden="true"
                                    />
                                    Capturar hora
                                </button>
                            )}
                            {can("manage_orders") && (
                                <button
                                    type="button"
                                    onClick={() => setIsCloseOpen(true)}
                                    disabled={!canClose}
                                    aria-describedby={canClose ? undefined : "close-order-hint"}
                                    className="btn-secondary flex h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <CheckIcon
                                        className="size-4.5"
                                        strokeWidth={2.4}
                                        aria-hidden="true"
                                    />
                                    Cerrar orden
                                </button>
                            )}
                            {can("deactivate") && (
                                <button
                                    type="button"
                                    onClick={() => setIsDeactivateOpen(true)}
                                    className="btn-secondary flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold text-error"
                                >
                                    <ArchiveBoxXMarkIcon
                                        className="size-4.5"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                    Dar de baja
                                </button>
                            )}
                        </div>
                        {!canClose && can("manage_orders") && (
                            <p id="close-order-hint" className="text-xs text-ink-soft">
                                Captura al menos una hora para cerrar la orden.
                            </p>
                        )}
                    </div>
                )}
            </div>

            {/* The badge already says the status: the notice says when and why, like the coil's */}
            {order.status === "inactive" && (
                <div
                    role="status"
                    className="flex flex-col gap-0.5 rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-sm text-warning-text"
                >
                    <p className="font-semibold">
                        Se dio de baja el {inactiveDay} a las {inactiveTime}
                        {byPerson(people.deactivatedBy)}
                    </p>
                    <p>{order.inactiveReason}</p>
                </div>
            )}

            <section className="flex flex-wrap items-center justify-between gap-5 rounded-xl border border-line bg-white p-5">
                <div>
                    <h2 className="text-lg font-bold">Lote</h2>
                    <p className="text-sm text-ink-soft">
                        El que va en las etiquetas del producto terminado
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <div aria-label={`Lote ${lot}`} className="flex flex-wrap gap-2">
                        <LotPart value={lot.slice(0, 3)} label="día juliano" />
                        <LotPart value={lot.slice(3, 5)} label="prensa" />
                        <LotPart value={lot.slice(5, 6)} label="turno" />
                        <LotPart value={lot.slice(6)} label="folio" />
                    </div>
                    <Link
                        to={traceLink(`ordenes/${order.id}`, lot)}
                        className="btn-secondary flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        <LinkIcon
                            className="size-4.5 text-accent"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        Ver trazabilidad
                    </Link>
                </div>
            </section>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-5">
                <Card title="Orden" hint="Los datos de arriba del papel">
                    <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
                        <Datum label="Fecha" note={`día juliano ${julianOf(lot)}`}>
                            {formatDay(order.orderDate)}
                        </Datum>
                        <Datum label="Turno">{order.shift}</Datum>
                        <Datum label="Prensa">{order.press.number}</Datum>
                        <Datum
                            label="Troquel"
                            note={
                                die.kind === "LR"
                                    ? "LR · 1 IZQ + 1 DER por golpe"
                                    : `${dieType(die.kind, die.piecesPerStroke)} · ${centerPieces(die.piecesPerStroke)} por golpe`
                            }
                        >
                            <CatalogLink
                                to={`/catalogos/troqueles/${die.id}/editar`}
                                title={die.name}
                                className="font-mono text-sm"
                            >
                                {die.name}
                            </CatalogLink>
                        </Datum>
                    </dl>
                </Card>
                <Card title="Rollo" hint="Copiado a la orden al crearla">
                    <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
                        <Datum
                            label="Subfolio"
                            note={<span className="font-mono">{coil.material.code}</span>}
                        >
                            <Link
                                to={`/aceros/rollos/${coil.id}`}
                                className="font-mono text-accent underline"
                            >
                                {order.subfolio}
                            </Link>
                        </Datum>
                        <Datum
                            label="Peso de inicio"
                            note={
                                order.coilSequence === 0
                                    ? "peso recibido del rollo"
                                    : "lo que le quedó al rollo"
                            }
                        >
                            {formatNumber(order.startWeightKg, 2)} kg
                        </Datum>
                        <Datum label="Gross weight" note="kg por golpe">
                            <span className="font-mono text-sm">
                                {formatGrossWeight(order.grossWeightKg)}
                            </span>
                        </Datum>
                        <Datum
                            label="Golpes"
                            note={`scrap del rollo ${formatNumber(order.scrapPercent, 2)}%`}
                        >
                            {formatNumber(order.strokes)}
                        </Datum>
                    </dl>
                    {/* A coil of another material than the die's: who let it go, and why */}
                    {order.otherMaterialAuthorizedBy && (
                        <div className="mt-4 flex flex-col gap-1 rounded-lg border border-warning/40 bg-warning-bg/60 px-3 py-2.5 text-[13.5px] leading-snug">
                            <p className="font-bold text-warning-text">Otro material, autorizado</p>
                            {die.material && (
                                <p>
                                    El troquel usa{" "}
                                    <span className="font-mono">{die.material.code}</span>.
                                </p>
                            )}
                            <p>
                                <span className="text-ink-soft">Autorizó:</span>{" "}
                                {order.otherMaterialAuthorizedBy}
                            </p>
                            <p className="break-words">
                                <span className="text-ink-soft">Motivo:</span>{" "}
                                {order.otherMaterialReason}
                            </p>
                        </div>
                    )}
                </Card>
            </div>

            <Card
                title="Piezas meta"
                hint="Golpes × piezas por golpe × (100% − scrap), hacia abajo"
            >
                <div className="overflow-x-auto rounded-lg border border-line">
                    <table className="w-full min-w-140 text-sm">
                        <thead>
                            <tr className="bg-page text-left text-xs text-ink-soft">
                                <th className="w-22 border-b border-line px-3 py-2.5 font-semibold">
                                    Lado
                                </th>
                                <th className="border-b border-line px-3 py-2.5 font-semibold">
                                    Número de parte
                                </th>
                                <th className="border-b border-line px-3 py-2.5 font-semibold">
                                    Nombre
                                </th>
                                <th className="border-b border-line px-3 py-2.5 text-right font-semibold">
                                    Piezas por golpe
                                </th>
                                <th className="border-b border-line px-3 py-2.5 text-right font-semibold">
                                    Meta
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.parts.map((part) => (
                                <tr key={part.id} className="border-b border-line last:border-b-0">
                                    <td className="px-3 py-2.5">
                                        <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-bold text-accent">
                                            {positionLabels[part.position]}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5 font-mono font-semibold">
                                        {part.partNumber.code}
                                    </td>
                                    <td className="px-3 py-2.5 text-ink-soft">
                                        {part.partNumber.name}
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                        {part.piecesPerStroke}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-[17px] font-bold tabular-nums">
                                        {formatNumber(part.goalPieces)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {order.status === "closed" && <OrderClosingSection order={order} />}

            <OrderHoursSection
                order={order}
                onEdit={
                    isOpen && can("capture_hours") ? (hour) => setHourDialog({ hour }) : undefined
                }
            />

            <CloseOrderDialog order={order} open={isCloseOpen} onClose={closeCloseDialog} />
            {/* Always there: if the order stops being open while an hour is being captured, the
                dialog stays to say why it was not saved */}
            <OrderHourDialog
                order={order}
                hour={hourDialog?.hour}
                open={hourDialog !== null}
                onClose={closeHourDialog}
            />
            {isOpen && (
                <DeactivateOrderDialog
                    orderId={order.id}
                    number={order.number}
                    coilFolio={coil.folio}
                    nextSubfolio={`${coil.folio}.${order.coilSequence + 1}`}
                    hourCount={order.hours.length}
                    goodPieces={order.hours.reduce(
                        (sum, hour) => sum + hour.parts.reduce((all, part) => all + part.pieces, 0),
                        0
                    )}
                    steelUsedKg={order.steelUsedKg}
                    open={isDeactivateOpen}
                    onClose={closeDeactivate}
                />
            )}
        </section>
    )
}

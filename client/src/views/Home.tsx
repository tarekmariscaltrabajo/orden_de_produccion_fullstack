import { useEffect, useState, type ReactNode } from "react"
import { PlusIcon } from "@heroicons/react/24/outline"
import { Link, useLoaderData, useRevalidator } from "react-router"
import { useCan } from "../hooks/useCan"
import { rowLinkClass, useRowLink } from "../hooks/useRowLink"
import type { homeLoader } from "../loaders/homeLoader"
import type { HomeEvent, HomeOpenOrder } from "../types/home"
import { positionLabels } from "../types/partNumber"
import { PLANT_TIME_ZONE } from "../config"
import { formatNumber } from "../utils/format"
import { hourLabel, plantDay, SHIFT_HOURS, suggestedShift } from "../utils/shift"

// How often the page asks again, so a floor tablet left open keeps up
const REFRESH_MS = 60_000

// The plant's date and time now, as Jueves 03/12/2026 · 19:40
function plantNow(moment: Date) {
    const parts = new Intl.DateTimeFormat("es-MX", {
        timeZone: PLANT_TIME_ZONE,
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(moment)
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ""
    const weekday = get("weekday")
    return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${get("day")}/${get("month")}/${get("year")} · ${get("hour")}:${get("minute")}`
}

// A moment in the plant's clock, as 07:30
function plantTime(iso: string) {
    return new Date(iso).toLocaleTimeString("es-MX", {
        timeZone: PLANT_TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    })
}

// Since when, in words: the time alone if it was today, with the day if not
function since(iso: string, today: string) {
    const day = plantDay(new Date(iso))
    if (day === today) return `las ${plantTime(iso)}`
    const [, month, date] = day.split("-")
    return `el ${date}/${month} a las ${plantTime(iso)}`
}

// A short date and time for the latest things: 03/12 17:00
function shortMoment(iso: string) {
    const [, month, date] = plantDay(new Date(iso)).split("-")
    return `${date}/${month} ${plantTime(iso)}`
}

// One side of an order against its goal
function Side({ part }: { part: HomeOpenOrder["parts"][number] }) {
    const share = part.goalPieces > 0 ? Math.min(100, (part.pieces / part.goalPieces) * 100) : 0
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span title={part.partNumber.code} className="min-w-0 truncate">
                    <span className="font-bold text-accent">{positionLabels[part.position]}</span>{" "}
                    <span className="font-mono text-ink-soft">{part.partNumber.code}</span>
                </span>
                <span className="shrink-0 tabular-nums">
                    <strong>{formatNumber(part.pieces)}</strong>{" "}
                    <span className="text-ink-soft">/ {formatNumber(part.goalPieces)}</span>
                </span>
            </div>
            <div
                role="img"
                aria-label={`${Math.round(share)}% de la meta`}
                className="h-2 overflow-hidden rounded-full bg-accent-soft"
            >
                <div className="h-full bg-accent" style={{ width: `${share}%` }} />
            </div>
        </div>
    )
}

// A press with its open order: what it runs, how far each side has gone and its last hour
function PressRow({ order, today }: { order: HomeOpenOrder; today: string }) {
    const rowLink = useRowLink()
    const status = order.stale
        ? order.lastCaptureAt
            ? `Sin capturar desde ${since(order.lastCaptureAt, today)}`
            : `Abierta desde ${since(order.openedAt, today)} y sin horas`
        : order.lastHour !== null
          ? `Última hora: ${hourLabel(order.lastHour)}`
          : "Todavía sin horas"

    return (
        <div
            {...rowLink(`/ordenes/${order.id}`)}
            // One line from 1280 px: press, order, the two sides and the status. Narrower, the
            // sides go to a second line; on a phone, everything stacks
            className={`relative grid gap-x-5 gap-y-3 overflow-hidden rounded-xl border border-line bg-white px-4.5 py-3.5 md:grid-cols-[7rem_minmax(0,1fr)_12.5rem] md:items-center xl:grid-cols-[7rem_minmax(0,1fr)_minmax(0,12rem)_minmax(0,12rem)_12.5rem] ${rowLinkClass}`}
        >
            {/* A press without captures is marked by a stripe on its left and a label, so several
                of them do not paint the whole page */}
            {order.stale && (
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-warning" />
            )}
            <div className="flex items-center gap-2 md:flex-col md:items-start md:gap-1">
                <span className="text-xl font-bold">Prensa {order.press.number}</span>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                    Turno {order.shift}
                </span>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5 text-[13.5px]">
                <span>
                    Orden{" "}
                    <Link
                        to={`/ordenes/${order.id}`}
                        className="font-mono font-bold text-accent hover:underline"
                    >
                        {order.number}
                    </Link>{" "}
                    · rollo <span className="font-mono">{order.subfolio}</span>
                </span>
                <span
                    title={order.die.name}
                    className="truncate font-mono text-[12.5px] text-ink-soft"
                >
                    {order.die.name}
                </span>
            </div>
            <p className="text-[13px] text-ink-soft xl:order-last">
                {order.stale ? (
                    <span className="inline-flex items-start gap-2 rounded-lg border border-warning/45 bg-white px-2.5 py-1.5 font-semibold text-warning-text">
                        <span
                            aria-hidden="true"
                            className="mt-1.25 size-2 shrink-0 rounded-full bg-warning"
                        />
                        {status}
                    </span>
                ) : (
                    status
                )}
            </p>
            {/* From 1280 px the sides take their own columns, between the order and the status.
                A C die has one side: an empty cell keeps the status in its column */}
            <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 md:col-span-3 xl:contents">
                {order.parts.map((part) => (
                    <Side key={part.id} part={part} />
                ))}
                {order.parts.length === 1 && <div className="hidden xl:block" />}
            </div>
        </div>
    )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex min-w-0 flex-[1_1_22rem] flex-col rounded-xl border border-line bg-white px-4.5 pt-4.5 pb-2">
            <h2 className="mb-1.5 text-base font-bold">{title}</h2>
            {children}
        </section>
    )
}

function PendingItem({ tone, children }: { tone: "warning" | "neutral"; children: ReactNode }) {
    return (
        <li className="flex items-start gap-2.5 border-t border-line py-2.5 text-[13.5px] leading-snug first:border-t-0">
            <span
                aria-hidden="true"
                className={`mt-1.5 size-2 shrink-0 rounded-full ${tone === "warning" ? "bg-warning" : "bg-ink-soft"}`}
            />
            <span>{children}</span>
        </li>
    )
}

// What one of the latest things was, in a few words, and where it leads
function eventText(event: HomeEvent): { what: string; detail: string; to?: string } {
    const order = event.order
    switch (event.kind) {
        case "order_opened":
            return {
                what: `Orden ${order?.number} abierta`,
                detail: `rollo ${order?.subfolio} · prensa ${order?.pressNumber}`,
                to: `/ordenes/${order?.id}`
            }
        case "order_closed":
            return {
                what: `Orden ${order?.number} cerrada`,
                detail: `prensa ${order?.pressNumber}`,
                to: `/ordenes/${order?.id}`
            }
        case "hour_captured":
            return {
                what: `Hora ${event.hour !== null && event.hour !== undefined ? hourLabel(event.hour) : ""} capturada`,
                detail: `orden ${order?.number} · prensa ${order?.pressNumber}`,
                to: `/ordenes/${order?.id}`
            }
        case "coil_registered":
            return {
                what: `Rollo ${event.coil?.folio} registrado`,
                detail: event.coil?.materialCode ?? "",
                to: `/aceros/rollos/${event.coil?.id}`
            }
    }
}

// The home page: what the presses are running, what is pending and the latest things
// The dies that do not say their material yet, in one line: one is named, several are
// counted. Until none is left, a coil of any material goes in their orders without asking
function DiesWithoutMaterial({ dies }: { dies: { id: number; name: string }[] }) {
    const can = useCan()
    const [only] = dies
    return (
        <PendingItem tone="neutral">
            {dies.length === 1 ? (
                <>
                    El troquel <span className="font-mono">{only.name}</span> no tiene material
                    todavía.{" "}
                    {can("manage_catalogs") && (
                        <Link
                            to={`/catalogos/troqueles/${only.id}/editar`}
                            className="font-semibold text-accent underline"
                        >
                            Asignar
                        </Link>
                    )}
                </>
            ) : (
                <>
                    {dies.length} troqueles no tienen material todavía.{" "}
                    {can("manage_catalogs") && (
                        <Link
                            to="/catalogos/troqueles"
                            className="font-semibold text-accent underline"
                        >
                            Asignar
                        </Link>
                    )}
                </>
            )}
        </PendingItem>
    )
}

export default function Home() {
    const home = useLoaderData<typeof homeLoader>()
    const can = useCan()
    const revalidator = useRevalidator()
    // The plant's clock for the header and the "since" texts, moved on with each refresh
    const [now, setNow] = useState(() => new Date())
    const today = plantDay(now)
    const shift = suggestedShift(now)
    const { pending } = home
    const pendingCount =
        pending.staleOrders.length +
        pending.diesMissingPartNumbers.length +
        pending.partNumbersWithoutDie.length +
        // The dies without material go in one line: before the first ones get it, it is all
        (pending.diesWithoutMaterial.length > 0 ? 1 : 0)

    // Asks again every minute while the page is in view, so a late order lights up by itself
    useEffect(() => {
        const timer = setInterval(() => {
            setNow(new Date())
            if (document.visibilityState === "visible" && revalidator.state === "idle") {
                void revalidator.revalidate()
            }
        }, REFRESH_MS)
        return () => clearInterval(timer)
    }, [revalidator])

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <h1 className="text-3xl font-bold">Inicio</h1>
                    <p className="text-sm text-ink-soft">
                        {plantNow(now)} · Turno {shift} ({SHIFT_HOURS[shift].start} –{" "}
                        {SHIFT_HOURS[shift].end})
                    </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                    {can("manage_coils") && (
                        <Link
                            to="/aceros/rollos/nuevo"
                            className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            Registrar rollo
                        </Link>
                    )}
                    {can("record_exits") && (
                        <Link
                            to="/producto-terminado?registrar=salida"
                            className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            Registrar salida de PT
                        </Link>
                    )}
                    {can("manage_orders") && (
                        <Link
                            to="/ordenes/nueva"
                            className="btn-primary flex h-11 items-center gap-2 rounded-lg bg-accent px-4.5 text-sm font-semibold text-white"
                        >
                            <PlusIcon className="size-4.5" strokeWidth={2.5} aria-hidden="true" />
                            Nueva orden
                        </Link>
                    )}
                </div>
            </div>

            <section className="flex flex-col gap-2.5" aria-labelledby="presses-title">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 id="presses-title" className="text-lg font-bold">
                        Prensas ahora
                    </h2>
                    <span className="text-sm text-ink-soft">
                        {home.openOrders.length === 1
                            ? "1 orden abierta"
                            : `${home.openOrders.length} órdenes abiertas`}
                    </span>
                </div>
                {home.openOrders.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-line-strong bg-white px-5 py-6 text-center text-sm text-ink-soft">
                        No hay órdenes abiertas.{" "}
                        {can("manage_orders") && (
                            <Link
                                to="/ordenes/nueva"
                                className="font-semibold text-accent underline"
                            >
                                Crear una
                            </Link>
                        )}
                    </p>
                ) : (
                    <>
                        {home.openOrders.map((order) => (
                            <PressRow key={order.id} order={order} today={today} />
                        ))}
                        <p className="text-[13px] text-ink-soft">
                            Solo las prensas con una orden abierta; cada fila lleva a su orden. En
                            ámbar, la que lleva más de {home.staleAfterHours} horas sin capturar o
                            no tiene horas.
                        </p>
                    </>
                )}
            </section>

            <div className="flex flex-wrap items-start gap-5">
                <Card title={pendingCount > 0 ? `Pendientes · ${pendingCount}` : "Pendientes"}>
                    {pendingCount === 0 ? (
                        <p className="pb-3 text-sm text-ink-soft">Nada pendiente.</p>
                    ) : (
                        <ul>
                            {pending.staleOrders.map((order) => (
                                <PendingItem key={`order-${order.id}`} tone="warning">
                                    {order.hourCount === 0
                                        ? `La orden ${order.number} se abrió ${since(order.since, today)} y no tiene horas.`
                                        : `La orden ${order.number} no se captura desde ${since(order.since, today)}.`}{" "}
                                    <Link
                                        to={`/ordenes/${order.id}`}
                                        className="font-semibold text-accent underline"
                                    >
                                        {can("capture_hours") ? "Capturar" : "Ver la orden"}
                                    </Link>
                                </PendingItem>
                            ))}
                            {pending.diesMissingPartNumbers.map((die) => (
                                <PendingItem key={`die-${die.id}`} tone="neutral">
                                    El troquel <span className="font-mono">{die.name}</span> no
                                    tiene número de parte{" "}
                                    {die.missing
                                        .map((position) => positionLabels[position])
                                        .join(" ni ")}
                                    : no entra en una orden.{" "}
                                    {can("manage_catalogs") && (
                                        <Link
                                            to="/catalogos/numeros-de-parte"
                                            className="font-semibold text-accent underline"
                                        >
                                            Asignar
                                        </Link>
                                    )}
                                </PendingItem>
                            ))}
                            {pending.partNumbersWithoutDie.map((partNumber) => (
                                <PendingItem key={`part-${partNumber.id}`} tone="neutral">
                                    El número de parte{" "}
                                    <span className="font-mono">{partNumber.code}</span> no tiene
                                    troquel.{" "}
                                    {can("manage_catalogs") && (
                                        <Link
                                            to={`/catalogos/numeros-de-parte/${partNumber.id}/editar`}
                                            className="font-semibold text-accent underline"
                                        >
                                            Asignar
                                        </Link>
                                    )}
                                </PendingItem>
                            ))}
                            {pending.diesWithoutMaterial.length > 0 && (
                                <DiesWithoutMaterial dies={pending.diesWithoutMaterial} />
                            )}
                        </ul>
                    )}
                </Card>

                <Card title="Lo último que pasó">
                    {home.recent.length === 0 ? (
                        <p className="pb-3 text-sm text-ink-soft">Todavía no hay movimientos.</p>
                    ) : (
                        <ul>
                            {home.recent.map((event, i) => {
                                const { what, detail, to } = eventText(event)
                                return (
                                    <li
                                        key={`${event.kind}-${event.at}-${i}`}
                                        className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 border-t border-line py-2.5 text-[13.5px] first:border-t-0"
                                    >
                                        <span className="text-ink-soft tabular-nums">
                                            {shortMoment(event.at)}
                                        </span>
                                        <span className="min-w-0">
                                            {to ? (
                                                <Link
                                                    to={to}
                                                    className="font-semibold text-ink hover:underline"
                                                >
                                                    {what}
                                                </Link>
                                            ) : (
                                                <strong>{what}</strong>
                                            )}{" "}
                                            <span className="text-ink-soft">{detail}</span>
                                        </span>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </Card>
            </div>
        </section>
    )
}

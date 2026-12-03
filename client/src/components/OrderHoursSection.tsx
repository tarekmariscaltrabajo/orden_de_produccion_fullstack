import { PencilIcon } from "@heroicons/react/24/outline"
import type { OrderDetail, OrderHour } from "../types/order"
import { positionLabels } from "../types/partNumber"
import { formatNumber } from "../utils/format"
import { hourLabel } from "../utils/shift"

type OrderHoursSectionProps = {
    order: OrderDetail
    // Opens the hour to correct it. Only an open order passes it: the others keep their hours
    onEdit?: (hour: OrderHour) => void
}

type Part = OrderDetail["parts"][number]

// What a part number has given so far, hour after hour
function totalsOf(hours: OrderHour[], part: Part) {
    let pieces = 0
    let scrap = 0
    for (const hour of hours) {
        const given = hour.parts.find((hourPart) => hourPart.orderPartId === part.id)
        pieces += given?.pieces ?? 0
        scrap += given?.scrapPieces ?? 0
    }
    return { pieces, scrap }
}

function SideBadge({ part }: { part: Part }) {
    return (
        <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-bold text-accent">
            {positionLabels[part.position]}
        </span>
    )
}

// A part number's pieces against its goal: how much is left, and its scrap
function Progress({ part, pieces, scrap }: { part: Part; pieces: number; scrap: number }) {
    const goal = part.goalPieces
    const percent = goal > 0 ? Math.min(100, (pieces / goal) * 100) : 100
    const reached = pieces >= goal
    return (
        <div className="flex min-w-0 flex-[1_1_16rem] flex-col gap-2 rounded-[10px] sm:max-w-[calc(50%-0.375rem)] border border-line px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2">
                <SideBadge part={part} />
                <span className="truncate font-mono text-[13px] text-ink-soft">
                    {part.partNumber.code}
                </span>
            </div>
            <p className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-2xl font-bold tabular-nums">{formatNumber(pieces)}</span>
                <span className="text-sm text-ink-soft">de {formatNumber(goal)} piezas</span>
            </p>
            <div
                role="img"
                aria-label={`${Math.floor(percent)}% de la meta`}
                className="h-2.5 overflow-hidden rounded-full bg-accent-soft"
            >
                <div
                    className={`h-full ${reached ? "bg-success" : "bg-accent"}`}
                    style={{ width: `${percent}%` }}
                />
            </div>
            <div className="flex flex-wrap justify-between gap-x-4 text-[13px] text-ink-soft">
                {reached ? (
                    <span className="font-semibold text-success">
                        Meta cumplida
                        {pieces > goal && <> · {formatNumber(pieces - goal)} de más</>}
                    </span>
                ) : (
                    <span>
                        Faltan{" "}
                        <strong className="text-ink tabular-nums">
                            {formatNumber(goal - pieces)}
                        </strong>
                    </span>
                )}
                <span>
                    Scrap <strong className="text-ink tabular-nums">{formatNumber(scrap)}</strong>
                </span>
            </div>
        </div>
    )
}

const cell = "px-3 py-2.5"
// A row on hover, solid so the hour that stays put on narrow screens covers what scrolls under it
const rowHover = "hover:bg-[color-mix(in_srgb,var(--color-accent-soft)_40%,white)]"
const hourOnRowHover = "group-hover:bg-[color-mix(in_srgb,var(--color-accent-soft)_40%,white)]"
// The hour stays at the left while the sides scroll, on screens too narrow for the whole table
const stickyHour = "sticky left-0 z-10"
const groupStart = "border-l border-line"

// The paper's hourly log: one line per clock hour, pieces and scrap per side, and the totals
export default function OrderHoursSection({ order, onEdit }: OrderHoursSectionProps) {
    const { hours, parts } = order
    const totals = parts.map((part) => totalsOf(hours, part))
    const count = hours.length
    const captured = `${count} ${count === 1 ? "hora capturada" : "horas capturadas"}`
    const summary =
        count === 0
            ? "Ninguna hora capturada"
            : order.status === "open"
              ? count === 24
                  ? `${captured}: ya están todas las del día · se corrigen mientras la orden esté abierta`
                  : `${captured} · se corrigen mientras la orden esté abierta`
              : `${captured} · quedaron fijas con la orden`
    // The hour, shift and pencil take what they need at the table's narrowest, 640px; the sides
    // split the rest, which fits a total of 24 hours at the limit: 24,000,000
    const sideWidth = `${(onEdit ? 64.25 : 72.5) / (parts.length * 2)}%`

    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
            <div>
                <h2 className="text-lg font-bold">Producción por hora</h2>
                <p className="text-sm text-ink-soft">{summary}</p>
            </div>

            <div className="flex flex-wrap gap-3">
                {parts.map((part, i) => (
                    <Progress key={part.id} part={part} {...totals[i]} />
                ))}
            </div>

            {count === 0 ? (
                <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-soft">
                    {order.status === "open"
                        ? "Aún no hay horas. Al terminar cada hora, captúrala con “Capturar hora”."
                        : "La orden no tuvo horas capturadas."}
                </p>
            ) : (
                <div className="relative overflow-x-auto rounded-lg border border-line">
                    <table className="w-full min-w-160 table-fixed text-sm">
                        <colgroup>
                            <col className="w-[18.5%]" />
                            <col className="w-[9.75%]" />
                            {parts.flatMap((part) => [
                                <col key={`${part.id}-pieces`} style={{ width: sideWidth }} />,
                                <col key={`${part.id}-scrap`} style={{ width: sideWidth }} />
                            ])}
                            {onEdit && <col className="w-[7.5%]" />}
                        </colgroup>
                        <thead className="bg-page">
                            <tr className="text-[12.5px] text-ink-soft">
                                <th
                                    rowSpan={2}
                                    scope="col"
                                    className={`${stickyHour} border-b border-line bg-page px-3 py-2 text-left align-bottom font-semibold`}
                                >
                                    Hora
                                </th>
                                <th
                                    rowSpan={2}
                                    scope="col"
                                    className="border-b border-line px-3 py-2 text-left align-bottom font-semibold"
                                >
                                    Turno
                                </th>
                                {parts.map((part) => (
                                    <th
                                        key={part.id}
                                        colSpan={2}
                                        scope="colgroup"
                                        className={`${groupStart} px-3 pt-2.5`}
                                    >
                                        <span
                                            title={part.partNumber.code}
                                            className="block border-b-2 border-accent pb-1.5 text-center text-[13px] font-bold text-accent"
                                        >
                                            {positionLabels[part.position]}
                                        </span>
                                    </th>
                                ))}
                                {onEdit && (
                                    <th rowSpan={2} className="border-b border-line">
                                        <span className="sr-only">Corregir</span>
                                    </th>
                                )}
                            </tr>
                            <tr className="text-xs text-ink-soft">
                                {parts.flatMap((part) => [
                                    <th
                                        key={`${part.id}-pieces`}
                                        scope="col"
                                        className={`${groupStart} border-b border-line px-3 pt-1.5 pb-2 text-right font-semibold`}
                                    >
                                        Piezas
                                    </th>,
                                    <th
                                        key={`${part.id}-scrap`}
                                        scope="col"
                                        className="border-b border-line px-3 pt-1.5 pb-2 text-right font-semibold"
                                    >
                                        Scrap
                                    </th>
                                ])}
                            </tr>
                        </thead>
                        <tbody>
                            {hours.map((hour) => (
                                <tr
                                    key={hour.id}
                                    className={`group border-b border-line last:border-b-0 ${rowHover}`}
                                >
                                    <th
                                        scope="row"
                                        className={`${cell} ${stickyHour} bg-white text-left font-semibold whitespace-nowrap tabular-nums ${hourOnRowHover}`}
                                    >
                                        {hourLabel(hour.hour)}
                                    </th>
                                    <td className={`${cell} text-ink-soft`}>T{hour.shift}</td>
                                    {parts.flatMap((part) => {
                                        const given = hour.parts.find(
                                            (hourPart) => hourPart.orderPartId === part.id
                                        )
                                        return [
                                            <td
                                                key={`${part.id}-pieces`}
                                                className={`${cell} ${groupStart} text-right font-semibold tabular-nums`}
                                            >
                                                {formatNumber(given?.pieces ?? 0)}
                                            </td>,
                                            <td
                                                key={`${part.id}-scrap`}
                                                className={`${cell} text-right text-ink-soft tabular-nums`}
                                            >
                                                {formatNumber(given?.scrapPieces ?? 0)}
                                            </td>
                                        ]
                                    })}
                                    {onEdit && (
                                        <td className="px-1.5 py-1 text-right">
                                            <button
                                                type="button"
                                                onClick={() => onEdit(hour)}
                                                title="Corregir esta hora"
                                                aria-label={`Corregir la hora ${hourLabel(hour.hour)}`}
                                                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
                                            >
                                                <PencilIcon
                                                    className="size-4"
                                                    strokeWidth={2}
                                                    aria-hidden="true"
                                                />
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="border-t border-line bg-page font-bold">
                            <tr>
                                <th
                                    scope="row"
                                    className={`${cell} ${stickyHour} bg-page text-left`}
                                >
                                    Total
                                </th>
                                <td />
                                {parts.flatMap((part, i) => [
                                    <td
                                        key={`${part.id}-pieces`}
                                        className={`${cell} ${groupStart} text-right tabular-nums`}
                                    >
                                        {formatNumber(totals[i].pieces)}
                                    </td>,
                                    <td
                                        key={`${part.id}-scrap`}
                                        className={`${cell} text-right text-ink-soft tabular-nums`}
                                    >
                                        {formatNumber(totals[i].scrap)}
                                    </td>
                                ])}
                                {onEdit && <td />}
                            </tr>
                        </tfoot>
                    </table>
                </div>
            )}
        </section>
    )
}

import type { orderPreviewLoader } from "../loaders/orderLoaders"
import { positionLabels } from "../types/partNumber"
import { formatGrossWeight, formatNumber } from "../utils/format"
import { orderServerMessages } from "../utils/orderMessages"
import { coilProblemMessage } from "../utils/orderMessages"

type OrderPlanPanelProps = {
    result?: Awaited<ReturnType<typeof orderPreviewLoader>>
    isLoading: boolean
}

// One part of the lot, with what it is under it
function LotPart({ value, label }: { value?: string; label: string }) {
    return (
        <div className="flex flex-col items-center gap-1">
            <span className="min-w-9 rounded-md bg-page px-1.5 py-1 text-center font-mono text-xl font-semibold">
                {value ?? "—"}
            </span>
            <span className="text-[11px] text-ink-soft">{label}</span>
        </div>
    )
}

function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
    return (
        <div className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
            <dt className="text-[13.5px] text-ink-soft">{label}</dt>
            <dd className="text-right">
                <span className="text-sm font-semibold tabular-nums">{value}</span>
                {note && <span className="block text-xs text-ink-soft">{note}</span>}
            </dd>
        </div>
    )
}

// What the server will save with the order, computed by it before saving. Dims while it
// computes again
export default function OrderPlanPanel({ result, isLoading }: OrderPlanPanelProps) {
    const plan = result?.state === "ready" ? result.plan : undefined
    const lot = plan?.lot

    return (
        <section
            aria-busy={isLoading}
            className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5"
        >
            <div>
                <h2 className="text-lg font-bold">Lo que calcula la app</h2>
                <p className="text-sm text-ink-soft">Se guarda así en la orden</p>
            </div>

            <div
                className={`flex flex-col gap-4 transition-opacity ${isLoading ? "opacity-50" : ""}`}
            >
                <div className="flex flex-col gap-2">
                    <span className="text-[13.5px] text-ink-soft">Lote</span>
                    <div
                        className="flex flex-wrap gap-1.5"
                        aria-label={lot ? `Lote ${lot}` : undefined}
                    >
                        <LotPart value={lot?.slice(0, 3)} label="día juliano" />
                        <LotPart value={lot?.slice(3, 5)} label="prensa" />
                        <LotPart value={lot?.slice(5, 6)} label="turno" />
                        <LotPart value={lot?.slice(6)} label="folio" />
                    </div>
                </div>

                {result?.state === "rejected" && (
                    <p role="alert" className="text-sm font-semibold text-error">
                        {orderServerMessages[result.problem.code] ??
                            coilProblemMessage(result.problem)}
                    </p>
                )}
                {result?.state === "failed" && (
                    <p role="alert" className="text-sm font-semibold text-error">
                        No se pudo calcular la orden. Revisa la conexión e inténtalo de nuevo.
                    </p>
                )}

                {plan ? (
                    <>
                        <dl>
                            <Row
                                label="Subfolio"
                                value={<span className="font-mono">{plan.subfolio}</span>}
                            />
                            <Row
                                label="Peso de inicio"
                                value={`${formatNumber(plan.startWeightKg, 2)} kg`}
                                note={
                                    plan.coil.status === "partial"
                                        ? "lo que le quedó al rollo"
                                        : "peso recibido del rollo"
                                }
                            />
                            <Row
                                label="Gross weight"
                                value={
                                    <span className="font-mono">
                                        {formatGrossWeight(plan.grossWeightKg)}
                                    </span>
                                }
                                note="kg por golpe"
                            />
                            <Row
                                label="Golpes"
                                value={formatNumber(plan.strokes)}
                                note="peso ÷ gross weight, hacia abajo"
                            />
                            <Row
                                label="Scrap del rollo"
                                value={`${formatNumber(plan.scrapPercent, 2)}%`}
                            />
                        </dl>
                        <div className="flex flex-col gap-2">
                            <span className="text-[13.5px] text-ink-soft">Piezas meta</span>
                            <ul className="flex flex-col gap-2">
                                {plan.parts.map((part) => (
                                    <li
                                        key={part.partNumberId}
                                        className="flex items-center gap-2.5 rounded-lg bg-page px-3 py-2.5"
                                    >
                                        <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-bold text-accent">
                                            {positionLabels[part.position]}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate font-mono text-[13.5px] font-semibold">
                                            {part.partNumber.code}
                                        </span>
                                        <span className="text-[17px] font-bold tabular-nums">
                                            {formatNumber(part.goalPieces)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <span className="text-xs text-ink-soft">
                                golpes × piezas por golpe × (100% − scrap), hacia abajo
                            </span>
                        </div>
                    </>
                ) : (
                    result?.state !== "rejected" &&
                    result?.state !== "failed" && (
                        <p className="rounded-lg bg-page px-3 py-2.5 text-sm text-ink-soft">
                            Elige el troquel, la prensa, el turno y el rollo para ver el subfolio,
                            los golpes y las piezas meta.
                        </p>
                    )
                )}
            </div>
        </section>
    )
}

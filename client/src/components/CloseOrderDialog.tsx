import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { ExclamationTriangleIcon, XMarkIcon } from "@heroicons/react/24/outline"
import { useFetcher } from "react-router"
import { check, pipe, string, type GenericSchema } from "valibot"
import {
    weightError,
    type CloseFormErrors,
    type closeOrderAction
} from "../actions/orderCloseActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { weightOf } from "../types/coil"
import {
    expectedLeftoverKg,
    LEFTOVER_TOLERANCE,
    partTotals,
    type OrderDetail
} from "../types/order"
import { positionLabels } from "../types/partNumber"
import { formatNumber } from "../utils/format"
import CoilStatusBadge from "./CoilStatusBadge"
import FieldError from "./FieldError"

type CloseOrderDialogProps = {
    order: OrderDetail
    open: boolean
    onClose: () => void
}

const weightSchema = (field: "tipsAndTailsKg" | "leftoverKg") =>
    pipe(
        string(),
        check(
            (value) => weightError(value, field) === undefined,
            (issue) => weightError(String(issue.input), field) ?? ""
        )
    )

// The fields checked while typed; the choice and the form's own errors come from the action
const fieldSchemas: Partial<Record<keyof CloseFormErrors, GenericSchema>> = {
    tipsAndTailsKg: weightSchema("tipsAndTailsKg"),
    leftoverKg: weightSchema("leftoverKg")
}

const choiceClass =
    "btn-option flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-line-strong text-sm font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"

const kg = (value: number) => `${formatNumber(value, 2)} kg`

// A weight in kg, with its unit inside the box
function WeightField({
    name,
    label,
    required,
    value,
    onChange,
    errors,
    help
}: {
    name: string
    label: string
    required?: boolean
    value: string
    onChange: (value: string) => void
    errors?: string[]
    help: ReactNode
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={name} className="text-sm font-semibold">
                {label}
                {required && (
                    <span aria-hidden="true" className="text-required">
                        {" "}
                        *
                    </span>
                )}
            </label>
            <div
                className={`flex h-11 items-center gap-2 rounded-lg border bg-white px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 ${
                    errors?.length ? "border-error ring-1 ring-error" : "border-line-strong"
                }`}
            >
                <input
                    id={name}
                    name={name}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    aria-required={required}
                    aria-invalid={Boolean(errors?.length)}
                    aria-describedby={`${name}-help ${name}-error`}
                    className="w-full min-w-0 bg-transparent text-right text-base font-semibold tabular-nums focus:outline-none"
                />
                <span className="text-sm text-ink-soft">kg</span>
            </div>
            <FieldError
                id={`${name}-error`}
                messages={errors}
                help={help}
                helpId={`${name}-help`}
            />
        </div>
    )
}

function Warning({ children }: { children: ReactNode }) {
    return (
        <p className="flex items-start gap-2.5 rounded-[10px] border border-warning/40 bg-warning-bg px-3.5 py-2.5 text-[13.5px] leading-snug text-warning-text">
            <ExclamationTriangleIcon className="mt-px size-4.5 shrink-0" aria-hidden="true" />
            <span>{children}</span>
        </p>
    )
}

// Closes an open order: tips and tails, whether the steel ran out and, if not, the leftover
// weighed, against the one its hours say the coil should have
export default function CloseOrderDialog({ order, open, onClose }: CloseOrderDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) {
            dialog.showModal()
            // The modal puts the focus on its first button: typing starts at the tips and tails
            dialog.querySelector<HTMLElement>("#tipsAndTailsKg")?.focus()
        }
        if (!open && dialog.open) dialog.close()
    }, [open])

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            aria-labelledby="close-order-title"
            className="m-auto w-[min(34rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {/* Mounted on each opening: the form starts over */}
            {open && <CloseForm order={order} onClose={onClose} />}
        </dialog>
    )
}

function CloseForm({ order, onClose }: Omit<CloseOrderDialogProps, "open">) {
    const fetcher = useFetcher<typeof closeOrderAction>()
    const isSubmitting = fetcher.state !== "idle"
    const data = fetcher.data
    const actionErrors = data && "errors" in data ? data.errors : undefined
    const { errors, onChange, onBlur, clearError } = useFieldErrors(fieldSchemas, actionErrors)

    const [tips, setTips] = useState("")
    const [finished, setFinished] = useState<"" | "yes" | "no">("")
    const [leftover, setLeftover] = useState("")

    // Closes once the order is closed, once per answer; the detail reloads closed
    const handled = useRef<unknown>(undefined)
    useEffect(() => {
        if (fetcher.state === "idle" && data && "done" in data && handled.current !== data) {
            handled.current = data
            onClose()
        }
    }, [fetcher.state, data, onClose])

    // One closing at a time: a double click would send it twice
    const isSending = useRef(false)
    useEffect(() => {
        if (fetcher.state === "idle") isSending.current = false
    }, [fetcher.state])
    function sendOnce(event: FormEvent<HTMLFormElement>) {
        if (isSending.current) event.preventDefault()
        else isSending.current = true
    }

    // The expected leftover follows the tips and tails as they are typed, while they read right
    const tipsKg = weightOf(tips)
    const expected = expectedLeftoverKg(order, Number.isNaN(tipsKg) ? null : tipsKg)
    // What the hours alone leave: below 0, they used more steel than the order had
    const afterHours = expectedLeftoverKg(order, null)
    const tolerance = order.startWeightKg * LEFTOVER_TOLERANCE
    const leftoverKg = weightOf(leftover)
    const difference = Number.isNaN(leftoverKg) ? null : Math.abs(leftoverKg - expected)
    const nextSubfolio = `${order.coil.folio}.${order.coilSequence + 1}`
    const hours = order.hours.length

    return (
        <fetcher.Form
            method="post"
            action={`/ordenes/${order.id}/cerrar`}
            noValidate
            onSubmit={sendOnce}
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <div className="flex items-start justify-between gap-3">
                <h2 id="close-order-title" className="text-lg font-bold">
                    Cerrar la orden <span className="font-mono">{order.number}</span>
                </h2>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar"
                    className="-mt-1 -mr-2 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:bg-page transition-colors active:bg-line"
                >
                    <XMarkIcon className="size-5" strokeWidth={2} aria-hidden="true" />
                </button>
            </div>

            <section
                aria-label="Lo que se produjo"
                className="flex flex-col gap-2 rounded-[10px] border border-line bg-page px-3.5 py-3"
            >
                <p className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 text-[13px] text-ink-soft">
                    <span>
                        Lo que se produjo · {hours} {hours === 1 ? "hora" : "horas"}
                    </span>
                    <span>
                        {formatNumber(order.strokesUsed)} golpes ≈{" "}
                        <strong className="text-ink tabular-nums">{kg(order.steelUsedKg)}</strong>{" "}
                        de acero
                    </span>
                </p>
                <div className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
                    {order.parts.map((part) => {
                        const { pieces, scrap } = partTotals(order.hours, part.id)
                        return (
                            <p
                                key={part.id}
                                className="flex flex-wrap items-baseline gap-x-2 text-sm"
                            >
                                <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-bold text-accent">
                                    {positionLabels[part.position]}
                                </span>
                                <strong className="tabular-nums">{formatNumber(pieces)}</strong>
                                <span className="text-ink-soft">
                                    piezas · {formatNumber(scrap)} scrap
                                </span>
                            </p>
                        )
                    })}
                </div>
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
                <WeightField
                    name="tipsAndTailsKg"
                    label="Puntas y colas"
                    value={tips}
                    onChange={setTips}
                    errors={errors.tipsAndTailsKg}
                    help="Lo cortado al inicio y al final del rollo. Si no se pesaron, déjalo vacío."
                />
                <div
                    role="radiogroup"
                    aria-labelledby="steelFinished-label"
                    aria-describedby="steelFinished-help steelFinished-error"
                    className="flex min-w-0 flex-col gap-1.5"
                >
                    <span id="steelFinished-label" className="text-sm font-semibold">
                        Termina acero
                        <span aria-hidden="true" className="text-required">
                            {" "}
                            *
                        </span>
                    </span>
                    <div className="flex gap-1.5">
                        {(
                            [
                                ["yes", "Sí"],
                                ["no", "No"]
                            ] as const
                        ).map(([value, text]) => (
                            <label key={value} className={choiceClass}>
                                <input
                                    type="radio"
                                    name="steelFinished"
                                    value={value}
                                    checked={finished === value}
                                    onChange={() => {
                                        setFinished(value)
                                        clearError("steelFinished")
                                    }}
                                    className="sr-only"
                                />
                                {text}
                            </label>
                        ))}
                    </div>
                    <FieldError
                        id="steelFinished-error"
                        messages={errors.steelFinished}
                        helpId="steelFinished-help"
                        help={
                            finished === "yes"
                                ? "Se acabó el rollo: no hay sobrante."
                                : finished === "no"
                                  ? "Le quedó acero al rollo."
                                  : "Si se acabó el acero del rollo con esta orden."
                        }
                    />
                </div>
            </div>

            {finished === "no" && (
                <div className="grid gap-4 sm:grid-cols-2">
                    <WeightField
                        name="leftoverKg"
                        label="Sobrante"
                        required
                        value={leftover}
                        onChange={setLeftover}
                        errors={errors.leftoverKg}
                        help="Lo que pesa lo que le quedó al rollo, en la báscula."
                    />
                    <div className="flex min-w-0 flex-col gap-1.5 sm:pt-6.5">
                        <p className="flex h-11 items-center justify-between gap-2 rounded-lg border border-dashed border-line-strong px-3 text-sm text-ink-soft">
                            <span>Esperado</span>
                            <strong className="text-ink tabular-nums">
                                {kg(Math.max(0, expected))}
                            </strong>
                        </p>
                        {difference !== null && difference <= tolerance && (
                            <p className="text-xs text-ink-soft">
                                Diferencia de {kg(difference)}: normal.
                            </p>
                        )}
                    </div>
                </div>
            )}

            {afterHours < 0 ? (
                <Warning>
                    Las horas capturadas usan <strong>{kg(-afterHours)}</strong> más de acero del
                    que tenía la orden ({kg(order.startWeightKg)}). Revisa las horas antes de
                    cerrar.
                </Warning>
            ) : expected < 0 ? (
                <Warning>
                    Las puntas y colas (<strong>{kg(tipsKg)}</strong>) pesan más que lo que le debía
                    quedar al rollo después de las horas ({kg(afterHours)}). Revisa el peso.
                </Warning>
            ) : finished === "no" && difference !== null && difference > tolerance ? (
                <Warning>
                    El sobrante y el esperado difieren <strong>{kg(difference)}</strong>, más de 3%
                    del peso de inicio. Revisa las horas capturadas o vuelve a pesar; si está bien,
                    puedes cerrar así.
                </Warning>
            ) : finished === "yes" && expected > tolerance ? (
                <Warning>
                    Con lo producido, al rollo le deberían quedar unos{" "}
                    <strong>{kg(expected)}</strong>. Si de verdad se terminó, puedes cerrar así.
                </Warning>
            ) : null}

            <p className="text-[13.5px] leading-relaxed text-ink-soft">
                {finished === "no" && (
                    <>
                        El rollo <span className="font-mono text-ink">{order.coil.folio}</span>{" "}
                        queda <CoilStatusBadge status="partial" /> con{" "}
                        {Number.isNaN(leftoverKg) ? (
                            "el sobrante"
                        ) : (
                            <strong className="text-ink">{kg(leftoverKg)}</strong>
                        )}
                        : su siguiente orden será la{" "}
                        <span className="font-mono text-ink">{nextSubfolio}</span> y arrancará con
                        ese peso.{" "}
                    </>
                )}
                {finished === "yes" && (
                    <>
                        El rollo <span className="font-mono text-ink">{order.coil.folio}</span>{" "}
                        queda <CoilStatusBadge status="consumed" /> y ya no se ofrece para otra
                        orden.{" "}
                    </>
                )}
                Las horas quedan fijas y la orden no se puede reabrir.
            </p>

            <FieldError id="close-order-error" messages={errors.form} />

            <div className="flex flex-wrap justify-end gap-2.5">
                <button
                    type="button"
                    onClick={onClose}
                    className="btn-secondary h-11 cursor-pointer rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                    Cerrar orden
                </button>
            </div>
        </fetcher.Form>
    )
}

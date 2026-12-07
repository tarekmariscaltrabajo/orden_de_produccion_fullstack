import { useEffect, useRef, useState, type FormEvent } from "react"
import { XMarkIcon } from "@heroicons/react/24/outline"
import { useFetcher } from "react-router"
import { check, pipe, string, type GenericSchema } from "valibot"
import { countError, type orderHourAction } from "../actions/orderHourActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { SHIFTS, type OrderDetail, type OrderHour, type Shift } from "../types/order"
import { positionLabels } from "../types/partNumber"
import { hourLabel, PLANT_DAY_HOURS, plantHour, shiftOfHour } from "../utils/shift"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

type OrderHourDialogProps = {
    order: OrderDetail
    // The hour to correct, or none to capture a new one
    hour?: OrderHour
    open: boolean
    onClose: () => void
}

const inputClass = `h-11 w-full rounded-lg border border-line-strong bg-white px-3 disabled:bg-page disabled:text-ink-soft focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`

const choiceClass =
    "btn-option flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-line-strong text-sm font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"

const countSchema = (label: "las piezas" | "el scrap") =>
    pipe(
        string(),
        check(
            (value) => countError(value, label) === undefined,
            (issue) => countError(String(issue.input), label) ?? ""
        )
    )

// The hour that just ended, if the order does not have it yet
function proposedHour(taken: Set<number>) {
    const justEnded = (plantHour() + 23) % 24
    return taken.has(justEnded) ? undefined : justEnded
}

// Captures an hour of an open order, or corrects or takes out one already captured
export default function OrderHourDialog({ order, hour, open, onClose }: OrderHourDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) {
            dialog.showModal()
            // The modal puts the focus on its first button: typing starts at the first count, or
            // at the hour when there is none to propose
            dialog.querySelector<HTMLElement>("[data-first-field]")?.focus()
        }
        if (!open && dialog.open) dialog.close()
    }, [open])

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            aria-labelledby="order-hour-title"
            className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {/* Mounted on each opening: the form starts over, with its own answers */}
            {open && <HourForm order={order} hour={hour} onClose={onClose} />}
        </dialog>
    )
}

function HourForm({ order, hour, onClose }: Omit<OrderHourDialogProps, "open">) {
    const fetcher = useFetcher<typeof orderHourAction>()
    const isSubmitting = fetcher.state !== "idle"
    const data = fetcher.data
    const actionErrors = data && "errors" in data ? data.errors : undefined

    const fields: Record<string, GenericSchema> = {}
    for (const part of order.parts) {
        fields[`pieces-${part.id}`] = countSchema("las piezas")
        fields[`scrap-${part.id}`] = countSchema("el scrap")
    }
    const { errors, onChange, onBlur, clearError } = useFieldErrors(fields, actionErrors)

    // The hours the order already has, but the one being corrected
    const taken = new Set(order.hours.filter((other) => other.id !== hour?.id).map((h) => h.hour))
    const choices = PLANT_DAY_HOURS.filter((option) => !taken.has(option))

    const [initialHour] = useState(() => hour?.hour ?? proposedHour(taken))
    const [hourValue, setHourValue] = useState(initialHour === undefined ? "" : String(initialHour))
    const [shift, setShift] = useState<Shift>(
        () => (hour?.shift as Shift | undefined) ?? shiftOfHour(initialHour ?? plantHour())
    )
    // The shift follows the hour until it is picked by hand. An hour saved with the other shift
    // was picked by hand
    const [shiftByHand, setShiftByHand] = useState(
        () => hour !== undefined && hour.shift !== shiftOfHour(hour.hour)
    )
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
    // An hour captured elsewhere while the dialog was open leaves the list: it is asked again
    const shownHour = hourValue !== "" && choices.includes(Number(hourValue)) ? hourValue : ""

    function pickHour(value: string) {
        setHourValue(value)
        clearError("hour")
        if (!shiftByHand && value !== "") setShift(shiftOfHour(Number(value)))
    }

    // Closes once the hour is saved or taken out, once per answer; the detail reloads with it
    const handled = useRef<unknown>(undefined)
    useEffect(() => {
        if (fetcher.state === "idle" && data && "done" in data && handled.current !== data) {
            handled.current = data
            onClose()
        }
    }, [fetcher.state, data, onClose])

    // One save at a time: a double click would send the hour twice, and the second answer, that
    // the hour is already captured, would hide that the first one saved it
    const isSending = useRef(false)
    useEffect(() => {
        if (fetcher.state === "idle") isSending.current = false
    }, [fetcher.state])
    function sendOnce(event: FormEvent<HTMLFormElement>) {
        if (isSending.current) event.preventDefault()
        else isSending.current = true
    }

    const formError = errors.form ?? errors.shift
    const valuesOf = (partId: number) => hour?.parts.find((given) => given.orderPartId === partId)

    return (
        <fetcher.Form
            method="post"
            action={`/ordenes/${order.id}/horas`}
            noValidate
            onSubmit={sendOnce}
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <div className="flex items-start justify-between gap-3">
                <h2 id="order-hour-title" className="text-lg font-bold">
                    {hour ? "Corregir hora" : "Capturar hora"} · orden{" "}
                    <span className="font-mono">{order.number}</span>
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

            {hour && <input type="hidden" name="hourId" value={hour.id} />}
            {order.parts.map((part) => (
                <input key={part.id} type="hidden" name="orderPartId" value={part.id} />
            ))}

            {/* While asking to take the hour out, its numbers stay in view but still */}
            <fieldset disabled={isConfirmingDelete} className="flex min-w-0 flex-col gap-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.3fr_1fr]">
                    <div className="flex min-w-0 flex-col gap-1.5">
                        <label htmlFor="hour" className="text-sm font-semibold">
                            Hora
                        </label>
                        <select
                            id="hour"
                            name="hour"
                            value={shownHour}
                            onChange={(event) => pickHour(event.target.value)}
                            data-first-field={initialHour === undefined ? "" : undefined}
                            aria-invalid={Boolean(errors.hour)}
                            aria-describedby="hour-help hour-error"
                            className={`${inputClass} text-[15px] tabular-nums`}
                        >
                            {shownHour === "" && <option value="">Elige la hora</option>}
                            {choices.map((option) => (
                                <option key={option} value={option}>
                                    {hourLabel(option)}
                                </option>
                            ))}
                        </select>
                        <FieldError
                            id="hour-error"
                            messages={errors.hour}
                            helpId="hour-help"
                            help={
                                hour
                                    ? "Las otras horas ya capturadas no salen."
                                    : initialHour === undefined
                                      ? "La hora que acaba de pasar ya está capturada. Las capturadas no salen."
                                      : "Propuesta: la hora que acaba de pasar. Las ya capturadas no salen."
                            }
                        />
                    </div>
                    <div
                        role="radiogroup"
                        aria-labelledby="shift-label"
                        className="flex min-w-0 flex-col gap-1.5"
                    >
                        <span id="shift-label" className="text-sm font-semibold">
                            Turno
                        </span>
                        <div className="flex gap-1.5">
                            {SHIFTS.map((option) => (
                                <label key={option} className={choiceClass}>
                                    <input
                                        type="radio"
                                        name="shift"
                                        value={option}
                                        checked={shift === option}
                                        onChange={() => {
                                            setShift(option)
                                            setShiftByHand(true)
                                        }}
                                        className="sr-only"
                                    />
                                    {option}
                                </label>
                            ))}
                        </div>
                        <p className="text-xs text-ink-soft">
                            {shiftByHand ? "Elegido a mano." : "Por la hora."}
                        </p>
                    </div>
                </div>

                {order.parts.map((part) => {
                    const given = valuesOf(part.id)
                    const piecesName = `pieces-${part.id}`
                    const scrapName = `scrap-${part.id}`
                    return (
                        <fieldset
                            key={part.id}
                            className="flex min-w-0 flex-col gap-2.5 rounded-[10px] border border-line px-3.5 pt-1 pb-3"
                        >
                            <legend className="flex items-center gap-2 px-1.5">
                                <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-bold text-accent">
                                    {positionLabels[part.position]}
                                </span>
                                <span className="font-mono text-[12.5px] text-ink-soft">
                                    {part.partNumber.code}
                                </span>
                            </legend>
                            <div className="grid grid-cols-2 gap-2.5">
                                {[
                                    { name: piecesName, label: "Piezas", value: given?.pieces },
                                    { name: scrapName, label: "Scrap", value: given?.scrapPieces }
                                ].map((field, i) => (
                                    <div key={field.name} className="flex min-w-0 flex-col gap-1.5">
                                        <label
                                            htmlFor={field.name}
                                            className="text-[13px] font-semibold"
                                        >
                                            {field.label}
                                        </label>
                                        <input
                                            id={field.name}
                                            name={field.name}
                                            type="text"
                                            inputMode="numeric"
                                            autoComplete="off"
                                            maxLength={12}
                                            defaultValue={field.value ?? ""}
                                            data-first-field={
                                                initialHour !== undefined &&
                                                part === order.parts[0] &&
                                                i === 0
                                                    ? ""
                                                    : undefined
                                            }
                                            aria-invalid={Boolean(errors[field.name])}
                                            aria-describedby={`${field.name}-error`}
                                            className={`${inputClass} text-right text-base font-semibold tabular-nums`}
                                        />
                                        <FieldError
                                            id={`${field.name}-error`}
                                            messages={errors[field.name]}
                                        />
                                    </div>
                                ))}
                            </div>
                        </fieldset>
                    )
                })}
            </fieldset>

            <FieldError id="hour-form-error" messages={formError} />

            {isConfirmingDelete && hour ? (
                <div
                    role="alert"
                    className="flex flex-col gap-3 rounded-xl border border-error/30 bg-error/5 p-4"
                >
                    <p className="text-sm">
                        ¿Borrar la hora{" "}
                        <strong className="tabular-nums">{hourLabel(hour.hour)}</strong>? Sus piezas
                        y scrap dejan de contar para la orden.
                    </p>
                    <div className="flex flex-wrap justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={() => setIsConfirmingDelete(false)}
                            className="btn-secondary h-11 cursor-pointer rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            No, dejarla
                        </button>
                        <button
                            type="submit"
                            name="intent"
                            value="delete"
                            autoFocus
                            disabled={isSubmitting}
                            className="btn-danger h-11 cursor-pointer rounded-lg bg-error px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Sí, borrarla
                        </button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-wrap items-center justify-end gap-2.5">
                    {hour && (
                        <button
                            type="button"
                            onClick={() => setIsConfirmingDelete(true)}
                            className="mr-auto h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-error hover:underline active:opacity-70"
                        >
                            Borrar esta hora
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn-secondary h-11 cursor-pointer rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        name="intent"
                        value={hour ? "update" : "create"}
                        disabled={isSubmitting}
                        className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {hour ? "Guardar cambios" : "Guardar hora"}
                    </button>
                </div>
            )}
        </fetcher.Form>
    )
}

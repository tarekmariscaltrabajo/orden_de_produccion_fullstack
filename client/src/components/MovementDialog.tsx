import { useEffect, useRef, useState, type FormEvent } from "react"
import { XMarkIcon } from "@heroicons/react/24/outline"
import { useFetcher } from "react-router"
import { check, pipe, string, type GenericSchema } from "valibot"
import {
    dayError,
    piecesOf,
    quantityError,
    textError,
    type MovementFormErrors,
    type MovementKindToRecord,
    type movementAction
} from "../actions/finishedProductActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { formatNumber } from "../utils/format"
import { plantDay } from "../utils/shift"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

type PartChoice = { id: number; code: string; name: string; stockPieces: number }

type MovementDialogProps = {
    kind: MovementKindToRecord
    // The part number it is for, or the ones to choose from
    partNumber?: PartChoice
    choices?: PartChoice[]
    open: boolean
    onClose: () => void
}

const inputClass = `h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-[15px] focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`

const fieldSchema = (rule: (value: string) => string | undefined) =>
    pipe(
        string(),
        check(
            (value) => rule(value) === undefined,
            (issue) => rule(String(issue.input)) ?? ""
        )
    )

const texts = {
    exit: {
        title: "Registrar salida",
        quantityHelp: (stock?: number) =>
            stock === undefined
                ? "No sale más de lo que hay."
                : `Hasta ${formatNumber(stock)}: no sale más de lo que hay.`,
        dayHelp: "Hoy, o el día del embarque.",
        textLabel: "Referencia",
        textHelp: "Remisión o factura con la que salió.",
        placeholder: "Remisión R-4702",
        submit: "Registrar salida"
    },
    adjustment: {
        title: "Ajustar existencia",
        quantityHelp: () => "Positivo suma, negativo resta: 1,200 o −5.",
        dayHelp: "El día del conteo.",
        textLabel: "Motivo",
        textHelp: "Por qué: conteo inicial, conteo físico…",
        placeholder: "Conteo inicial",
        submit: "Guardar ajuste"
    }
}

// Records an exit or an adjustment of finished product. Neither is edited afterwards
export default function MovementDialog(props: MovementDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const { open, onClose } = props

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) {
            dialog.showModal()
            // The modal puts the focus on its first button: typing starts at its first field
            dialog.querySelector<HTMLElement>("[data-first-field]")?.focus()
        }
        if (!open && dialog.open) dialog.close()
    }, [open])

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            aria-labelledby="movement-title"
            className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {/* Mounted on each opening: the form starts over */}
            {open && <MovementForm {...props} />}
        </dialog>
    )
}

function MovementForm({ kind, partNumber, choices = [], onClose }: MovementDialogProps) {
    const fetcher = useFetcher<typeof movementAction>()
    const isSubmitting = fetcher.state !== "idle"
    const data = fetcher.data
    const actionErrors = data && "errors" in data ? data.errors : undefined
    const fields: Partial<Record<keyof MovementFormErrors, GenericSchema>> = {
        quantity: fieldSchema((value) => quantityError(value, kind)),
        day: fieldSchema(dayError),
        text: fieldSchema((value) => textError(value, kind))
    }
    const { errors, onChange, onBlur, clearError } = useFieldErrors(fields, actionErrors)
    const copy = texts[kind]

    // An exit only makes sense for a part number with pieces
    const options = kind === "exit" ? choices.filter((choice) => choice.stockPieces > 0) : choices
    const [chosenId, setChosenId] = useState(partNumber ? String(partNumber.id) : "")
    const chosen = partNumber ?? options.find((choice) => String(choice.id) === chosenId)
    const [quantity, setQuantity] = useState("")
    const [today] = useState(() => plantDay())

    // Closes once it is recorded, once per answer; the screen reloads with it
    const handled = useRef<unknown>(undefined)
    useEffect(() => {
        if (fetcher.state === "idle" && data && "done" in data && handled.current !== data) {
            handled.current = data
            onClose()
        }
    }, [fetcher.state, data, onClose])

    // One at a time: a double click would record it twice
    const isSending = useRef(false)
    useEffect(() => {
        if (fetcher.state === "idle") isSending.current = false
    }, [fetcher.state])
    function sendOnce(event: FormEvent<HTMLFormElement>) {
        if (isSending.current) event.preventDefault()
        else isSending.current = true
    }

    const pieces = piecesOf(quantity, kind === "adjustment")
    const after =
        chosen && !Number.isNaN(pieces) && pieces !== 0
            ? chosen.stockPieces + (kind === "exit" ? -pieces : pieces)
            : null

    return (
        <fetcher.Form
            method="post"
            action="/producto-terminado/movimientos"
            noValidate
            onSubmit={sendOnce}
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <input type="hidden" name="kind" value={kind} />
            <div className="flex items-start justify-between gap-3">
                <h2 id="movement-title" className="text-lg font-bold">
                    {copy.title}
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

            {partNumber ? (
                <>
                    <input type="hidden" name="partNumberId" value={partNumber.id} />
                    <PartSummary part={partNumber} />
                </>
            ) : (
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="partNumberId" className="text-sm font-semibold">
                        Número de parte{" "}
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    </label>
                    <select
                        id="partNumberId"
                        name="partNumberId"
                        value={chosenId}
                        onChange={(event) => {
                            setChosenId(event.target.value)
                            clearError("partNumberId")
                        }}
                        data-first-field=""
                        aria-invalid={Boolean(errors.partNumberId)}
                        aria-describedby="partNumberId-help partNumberId-error"
                        className={`${inputClass} font-mono`}
                    >
                        <option value="">Elige el número de parte</option>
                        {options.map((choice) => (
                            <option key={choice.id} value={choice.id}>
                                {choice.code} · {formatNumber(choice.stockPieces)} pzas
                            </option>
                        ))}
                    </select>
                    <FieldError
                        id="partNumberId-error"
                        messages={errors.partNumberId}
                        helpId="partNumberId-help"
                        help={
                            kind === "exit"
                                ? "Solo los que tienen existencia."
                                : "Los números de parte activos."
                        }
                    />
                </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor="quantity" className="text-sm font-semibold">
                        Cantidad{" "}
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    </label>
                    <input
                        id="quantity"
                        name="quantity"
                        type="text"
                        inputMode={kind === "exit" ? "numeric" : "text"}
                        autoComplete="off"
                        maxLength={14}
                        value={quantity}
                        onChange={(event) => setQuantity(event.target.value)}
                        data-first-field={partNumber ? "" : undefined}
                        aria-invalid={Boolean(errors.quantity)}
                        aria-describedby="quantity-help quantity-error"
                        className={`${inputClass} text-right font-semibold tabular-nums`}
                    />
                    <FieldError
                        id="quantity-error"
                        messages={errors.quantity}
                        helpId="quantity-help"
                        help={copy.quantityHelp(chosen?.stockPieces)}
                    />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor="day" className="text-sm font-semibold">
                        Fecha{" "}
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    </label>
                    <input
                        id="day"
                        name="day"
                        type="date"
                        defaultValue={today}
                        max={today}
                        aria-invalid={Boolean(errors.day)}
                        aria-describedby="day-help day-error"
                        className={`${inputClass} tabular-nums`}
                    />
                    <FieldError
                        id="day-error"
                        messages={errors.day}
                        helpId="day-help"
                        help={copy.dayHelp}
                    />
                </div>
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="text" className="text-sm font-semibold">
                    {copy.textLabel}{" "}
                    <span aria-hidden="true" className="text-required">
                        *
                    </span>
                </label>
                <input
                    id="text"
                    name="text"
                    type="text"
                    autoComplete="off"
                    maxLength={kind === "exit" ? 100 : 255}
                    placeholder={copy.placeholder}
                    aria-invalid={Boolean(errors.text)}
                    aria-describedby="text-help text-error"
                    className={inputClass}
                />
                <FieldError
                    id="text-error"
                    messages={errors.text}
                    helpId="text-help"
                    help={copy.textHelp}
                />
            </div>

            <p className="text-sm text-ink-soft">
                {after !== null && (
                    <>
                        {after < 0 ? (
                            <strong className="text-error">
                                Dejaría la existencia en {formatNumber(after)}: no puede bajar de 0.
                            </strong>
                        ) : (
                            <>
                                Quedarán{" "}
                                <strong className="text-ink tabular-nums">
                                    {formatNumber(after)}
                                </strong>{" "}
                                piezas.
                            </>
                        )}{" "}
                    </>
                )}
                {kind === "exit" ? "La salida" : "El ajuste"} no se edita ni se borra: un error se
                corrige con un ajuste.
            </p>

            <FieldError id="movement-error" messages={errors.form} />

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
                    {copy.submit}
                </button>
            </div>
        </fetcher.Form>
    )
}

// The part number the movement is for, with its stock
function PartSummary({ part }: { part: PartChoice }) {
    return (
        <div className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-page px-3.5 py-3">
            <div className="min-w-0">
                <p className="truncate font-mono font-semibold">{part.code}</p>
                <p className="truncate text-xs text-ink-soft">{part.name}</p>
            </div>
            <div className="shrink-0 text-right">
                <p className="text-xs text-ink-soft">Existencia</p>
                <p className="text-xl font-bold tabular-nums">{formatNumber(part.stockPieces)}</p>
            </div>
        </div>
    )
}

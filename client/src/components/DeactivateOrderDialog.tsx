import { useEffect, useRef } from "react"
import { useFetcher } from "react-router"
import type { deactivateOrderAction } from "../actions/orderActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { DeactivateFormSchema } from "../types/coil"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"
import { formatNumber } from "../utils/format"

type DeactivateOrderDialogProps = {
    orderId: number
    number: number
    coilFolio: number
    // The subfolio the coil's next order will take: this one keeps its own
    nextSubfolio: string
    // What its hours made: a deactivated order counts none of it
    hourCount: number
    goodPieces: number
    steelUsedKg: number
    open: boolean
    onClose: () => void
}

// Asks for the reason before taking an open order out
export default function DeactivateOrderDialog({
    orderId,
    number,
    coilFolio,
    nextSubfolio,
    hourCount,
    goodPieces,
    steelUsedKg,
    open,
    onClose
}: DeactivateOrderDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const fetcher = useFetcher<typeof deactivateOrderAction>()
    const isSubmitting = fetcher.state !== "idle"
    const data = fetcher.data
    const actionErrors = data && "errors" in data ? data.errors : undefined
    const { errors, onChange, onBlur } = useFieldErrors(DeactivateFormSchema.entries, actionErrors)
    const conflict = data && "conflict" in data ? data.conflict : undefined

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) dialog.showModal()
        if (!open && dialog.open) dialog.close()
    }, [open])

    // Closes once the order is taken out, once per answer; the detail reloads with its new status
    const handled = useRef<unknown>(undefined)
    useEffect(() => {
        if (fetcher.state === "idle" && data && "done" in data && handled.current !== data) {
            handled.current = data
            onClose()
        }
    }, [fetcher.state, data, onClose])

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            aria-labelledby="deactivate-order-title"
            className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {open && (
                <fetcher.Form
                    method="post"
                    action={`/ordenes/${orderId}`}
                    noValidate
                    onChange={onChange}
                    onBlur={onBlur}
                    className="flex flex-col gap-4"
                >
                    <h2 id="deactivate-order-title" className="text-lg font-bold">
                        Dar de baja la orden <span className="font-mono">{number}</span>
                    </h2>
                    <p className="text-sm leading-relaxed text-ink-soft">
                        La orden no se borra: queda como{" "}
                        <strong className="text-ink">Dada de baja</strong>, con su motivo. El rollo{" "}
                        <span className="font-mono text-ink">{coilFolio}</span> queda libre para
                        otra orden, que será la{" "}
                        <span className="font-mono text-ink">{nextSubfolio}</span>.
                    </p>
                    {/* A deactivation is for an order created by mistake. One that already ran
                        loses its steel and its pieces: it should be closed */}
                    {hourCount > 0 && (
                        <div
                            role="alert"
                            className="flex flex-col gap-1.5 rounded-lg border border-warning bg-warning-bg px-3.5 py-3 text-sm leading-relaxed text-warning-text"
                        >
                            <p className="font-semibold">
                                Esta orden ya tiene{" "}
                                {hourCount === 1
                                    ? "1 hora capturada"
                                    : `${hourCount} horas capturadas`}
                                : {formatNumber(goodPieces)} piezas buenas y unos{" "}
                                {formatNumber(steelUsedKg, 2)} kg de acero.
                            </p>
                            <p>
                                Al darla de baja, ese acero no se descuenta del rollo y esas piezas
                                no entran a producto terminado. Si la orden sí corrió en la prensa,
                                ciérrala en lugar de darla de baja.
                            </p>
                        </div>
                    )}
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="reason" className="text-sm font-semibold">
                            Motivo{" "}
                            <span aria-hidden="true" className="text-required">
                                *
                            </span>
                        </label>
                        <textarea
                            id="reason"
                            name="reason"
                            rows={3}
                            maxLength={255}
                            autoFocus
                            aria-required="true"
                            aria-invalid={Boolean(errors?.reason)}
                            aria-describedby="reason-help reason-error"
                            placeholder="Se capturó dos veces, rollo equivocado…"
                            className={`w-full resize-y rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`}
                        />
                        <FieldError
                            id="reason-error"
                            messages={errors?.reason}
                            help="Por qué se da de baja. Hasta 255 caracteres."
                            helpId="reason-help"
                        />
                        <FieldError
                            id="reason-conflict"
                            messages={conflict ? [conflict] : undefined}
                        />
                    </div>
                    <div className="flex justify-end gap-2.5">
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
                            className="btn-danger h-11 cursor-pointer rounded-lg bg-error px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Dar de baja
                        </button>
                    </div>
                </fetcher.Form>
            )}
        </dialog>
    )
}

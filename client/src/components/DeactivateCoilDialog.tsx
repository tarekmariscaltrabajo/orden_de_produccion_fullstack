import { useEffect, useRef } from "react"
import { useFetcher } from "react-router"
import type { coilStatusAction } from "../actions/coilActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { DeactivateFormSchema } from "../types/coil"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

type DeactivateCoilDialogProps = {
    folio: number
    open: boolean
    onClose: () => void
}

// Asks for the reason before taking the coil out
export default function DeactivateCoilDialog({ folio, open, onClose }: DeactivateCoilDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const fetcher = useFetcher<typeof coilStatusAction>()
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

    // Closes once the coil is taken out, once per answer; the detail reloads with its new status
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
            aria-labelledby="deactivate-title"
            className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {open && (
                <fetcher.Form
                    method="post"
                    noValidate
                    onChange={onChange}
                    onBlur={onBlur}
                    className="flex flex-col gap-4"
                >
                    <input type="hidden" name="intent" value="deactivate" />
                    <h2 id="deactivate-title" className="text-lg font-bold">
                        Dar de baja el rollo {folio}
                    </h2>
                    <p className="text-sm text-ink-soft">
                        El rollo no se borra: deja de aparecer al crear órdenes, pero sigue en la
                        lista y en el historial. Se puede reactivar.
                    </p>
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
                            aria-describedby="reason-error"
                            placeholder="Oxidado, dañado, regresado al proveedor, registrado por error…"
                            className={`w-full resize-y rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`}
                        />
                        <FieldError id="reason-error" messages={errors?.reason} />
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
                            className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Dar de baja
                        </button>
                    </div>
                </fetcher.Form>
            )}
        </dialog>
    )
}

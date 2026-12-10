import { useEffect, useRef } from "react"
import { useFetcher } from "react-router"
import type { newSupplierAction } from "../actions/supplierActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { SupplierFieldsSchema, type Supplier } from "../types/supplier"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

type NewSupplierDialogProps = {
    open: boolean
    onClose: () => void
    onCreated: (supplier: Supplier) => void
}

const inputClass = `h-11 rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

// Registers a supplier without leaving the coil form, through the catalog's own action.
// What the user typed in the coil form stays as it was
export default function NewSupplierDialog({ open, onClose, onCreated }: NewSupplierDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const fetcher = useFetcher<typeof newSupplierAction>()
    const isSubmitting = fetcher.state !== "idle"
    const actionErrors = fetcher.data && "errors" in fetcher.data ? fetcher.data.errors : undefined
    const { errors, onChange, onBlur } = useFieldErrors(SupplierFieldsSchema.entries, actionErrors)
    const created = fetcher.data && "created" in fetcher.data ? fetcher.data.created : undefined

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) dialog.showModal()
        if (!open && dialog.open) dialog.close()
    }, [open])

    // Hands the new supplier over once, when the catalog answers
    const handedOver = useRef<number>(undefined)
    useEffect(() => {
        if (created && handedOver.current !== created.id) {
            handedOver.current = created.id
            onCreated(created)
        }
    }, [created, onCreated])

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            aria-labelledby="new-supplier-title"
            className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {open && (
                <fetcher.Form
                    method="post"
                    action="/catalogos/proveedores"
                    noValidate
                    onChange={onChange}
                    onBlur={onBlur}
                    className="flex flex-col gap-4"
                >
                    <h2 id="new-supplier-title" className="text-lg font-bold">
                        Nuevo proveedor
                    </h2>
                    <input type="hidden" name="isActive" value="on" />
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="new-supplier-name" className="text-sm font-semibold">
                            Nombre{" "}
                            <span aria-hidden="true" className="text-required">
                                *
                            </span>
                        </label>
                        <input
                            id="new-supplier-name"
                            name="name"
                            placeholder="Ej. San Luis Metal Forming"
                            autoComplete="off"
                            autoFocus
                            aria-required="true"
                            aria-invalid={Boolean(errors?.name)}
                            aria-describedby="new-supplier-name-help new-supplier-name-error"
                            className={inputClass}
                        />
                        <FieldError
                            id="new-supplier-name-error"
                            messages={errors?.name}
                            help="El que viene en la factura. No se repite."
                            helpId="new-supplier-name-help"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="new-supplier-notes" className="text-sm font-semibold">
                            Notas
                        </label>
                        <input
                            id="new-supplier-notes"
                            name="notes"
                            autoComplete="off"
                            aria-invalid={Boolean(errors?.notes)}
                            aria-describedby="new-supplier-notes-help new-supplier-notes-error"
                            className={inputClass}
                        />
                        <FieldError
                            id="new-supplier-notes-error"
                            messages={errors?.notes}
                            help="Opcional"
                            helpId="new-supplier-notes-help"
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
                            Guardar proveedor
                        </button>
                    </div>
                </fetcher.Form>
            )}
        </dialog>
    )
}

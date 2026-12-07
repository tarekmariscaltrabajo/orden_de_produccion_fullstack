import { useEffect, useRef } from "react"
import { useFetcher } from "react-router"
import type { newMaterialAction } from "../actions/materialActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { MaterialFieldsSchema, type Material } from "../types"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

type NewMaterialDialogProps = {
    open: boolean
    onClose: () => void
    onCreated: (material: Material) => void
}

const inputClass = `h-11 rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

// Registers a material without leaving the coil form, through the catalog's own action.
// What the user typed in the coil form stays as it was
export default function NewMaterialDialog({ open, onClose, onCreated }: NewMaterialDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const fetcher = useFetcher<typeof newMaterialAction>()
    const isSubmitting = fetcher.state !== "idle"
    const actionErrors = fetcher.data && "errors" in fetcher.data ? fetcher.data.errors : undefined
    const { errors, onChange, onBlur } = useFieldErrors(MaterialFieldsSchema.entries, actionErrors)
    const created = fetcher.data && "created" in fetcher.data ? fetcher.data.created : undefined

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) dialog.showModal()
        if (!open && dialog.open) dialog.close()
    }, [open])

    // Hands the new material over once, when the catalog answers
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
            aria-labelledby="new-material-title"
            className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {open && (
                <fetcher.Form
                    method="post"
                    action="/catalogos/materiales"
                    noValidate
                    onChange={onChange}
                    onBlur={onBlur}
                    className="flex flex-col gap-4"
                >
                    <h2 id="new-material-title" className="text-lg font-bold">
                        Nuevo material
                    </h2>
                    <input type="hidden" name="isActive" value="on" />
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="new-material-code" className="text-sm font-semibold">
                            Código{" "}
                            <span aria-hidden="true" className="text-required">
                                *
                            </span>
                        </label>
                        <input
                            id="new-material-code"
                            name="code"
                            placeholder="Ej. AC-CMAL3004LR"
                            autoComplete="off"
                            autoFocus
                            aria-required="true"
                            aria-invalid={Boolean(errors?.code)}
                            aria-describedby="new-material-code-help new-material-code-error"
                            className={`${inputClass} font-mono`}
                        />
                        <FieldError
                            id="new-material-code-error"
                            messages={errors?.code}
                            help="Único. Se guarda en mayúsculas."
                            helpId="new-material-code-help"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="new-material-description" className="text-sm font-semibold">
                            Descripción
                        </label>
                        <input
                            id="new-material-description"
                            name="description"
                            autoComplete="off"
                            aria-invalid={Boolean(errors?.description)}
                            aria-describedby="new-material-description-help new-material-description-error"
                            className={inputClass}
                        />
                        <FieldError
                            id="new-material-description-error"
                            messages={errors?.description}
                            help="Opcional"
                            helpId="new-material-description-help"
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
                            Guardar material
                        </button>
                    </div>
                </fetcher.Form>
            )}
        </dialog>
    )
}

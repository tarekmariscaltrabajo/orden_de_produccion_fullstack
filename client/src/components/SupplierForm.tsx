import { Form, Link, useNavigation } from "react-router"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { SupplierFieldsSchema, type Supplier } from "../types/supplier"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

export type SupplierFormErrors = {
    name?: string[]
    notes?: string[]
}

type SupplierFormProps = {
    supplier?: Supplier
    errors?: SupplierFormErrors
    submitLabel: string
    cancelTo?: string
}

const inputClass = `h-11 rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

export default function SupplierForm({
    supplier,
    errors: actionErrors,
    submitLabel,
    cancelTo
}: SupplierFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const { errors, onChange, onBlur } = useFieldErrors(SupplierFieldsSchema.entries, actionErrors)

    return (
        <Form
            method="post"
            noValidate
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <div className="flex flex-col gap-1.5">
                <label htmlFor="name" className="text-sm font-semibold">
                    Nombre{" "}
                    <span aria-hidden="true" className="text-required">
                        *
                    </span>
                </label>
                <input
                    id="name"
                    name="name"
                    defaultValue={supplier?.name}
                    placeholder="Ej. San Luis Metal Forming"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.name)}
                    aria-describedby="name-help name-error"
                    className={inputClass}
                />
                <FieldError
                    id="name-error"
                    messages={errors?.name}
                    help="El que viene en la factura. No se repite."
                    helpId="name-help"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="notes" className="text-sm font-semibold">
                    Notas
                </label>
                <input
                    id="notes"
                    name="notes"
                    defaultValue={supplier?.notes ?? ""}
                    autoComplete="off"
                    aria-invalid={Boolean(errors?.notes)}
                    aria-describedby="notes-help notes-error"
                    className={inputClass}
                />
                <FieldError
                    id="notes-error"
                    messages={errors?.notes}
                    help="Opcional"
                    helpId="notes-help"
                />
            </div>

            <label className="flex items-center gap-2.5 text-sm">
                <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked={supplier?.isActive ?? true}
                    className="size-4.5 accent-accent"
                />
                Activo
            </label>

            <div className="flex justify-end gap-2.5">
                {cancelTo && (
                    <Link
                        to={cancelTo}
                        className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        Cancelar
                    </Link>
                )}
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                    {isSubmitting ? "Guardando..." : submitLabel}
                </button>
            </div>
        </Form>
    )
}

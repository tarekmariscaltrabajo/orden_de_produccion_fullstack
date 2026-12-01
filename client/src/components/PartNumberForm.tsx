import { Form, Link, useNavigation } from "react-router"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { PartNumberFieldsSchema, type PartNumber } from "../types/partNumber"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

export type PartNumberFormErrors = {
    code?: string[]
    name?: string[]
    notes?: string[]
}

type PartNumberFormProps = {
    partNumber?: PartNumber
    errors?: PartNumberFormErrors
    submitLabel: string
    cancelTo?: string
}

const fieldClass = `rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

export default function PartNumberForm({
    partNumber,
    errors: actionErrors,
    submitLabel,
    cancelTo
}: PartNumberFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const { errors, onChange, onBlur } = useFieldErrors(
        PartNumberFieldsSchema.entries,
        actionErrors
    )

    return (
        <Form
            method="post"
            noValidate
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <div className="flex flex-col gap-1.5">
                <label htmlFor="code" className="text-sm font-semibold">
                    Código{" "}
                    <span aria-hidden="true" className="text-required">
                        *
                    </span>
                </label>
                <input
                    id="code"
                    name="code"
                    defaultValue={partNumber?.code}
                    placeholder="Ej. ESB3004D-AA"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.code)}
                    aria-describedby="code-help code-error"
                    className={`h-11 font-mono ${fieldClass}`}
                />
                <FieldError
                    id="code-error"
                    messages={errors?.code}
                    help="El que ya usa la planta. Único, se guarda en mayúsculas."
                    helpId="code-help"
                />
            </div>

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
                    defaultValue={partNumber?.name}
                    placeholder="Cómo se le dice a la pieza"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.name)}
                    aria-describedby="name-error"
                    className={`h-11 ${fieldClass}`}
                />
                <FieldError id="name-error" messages={errors?.name} />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="notes" className="text-sm font-semibold">
                    Notas
                </label>
                <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    defaultValue={partNumber?.notes ?? ""}
                    aria-invalid={Boolean(errors?.notes)}
                    aria-describedby="notes-help notes-error"
                    className={`resize-y py-2.5 ${fieldClass}`}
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
                    defaultChecked={partNumber?.isActive ?? true}
                    className="size-4.5 accent-accent"
                />
                Activo
            </label>

            <div className="flex justify-end gap-2.5">
                {cancelTo && (
                    <Link
                        to={cancelTo}
                        className="flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        Cancelar
                    </Link>
                )}
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                    {isSubmitting ? "Guardando..." : submitLabel}
                </button>
            </div>
        </Form>
    )
}

import { Form, Link, useNavigation } from "react-router"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { MaterialFieldsSchema, type Material } from "../types"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"
import { CODE_HELP } from "../types/code"

export type MaterialFormErrors = {
    code?: string[]
    description?: string[]
}

type MaterialFormProps = {
    material?: Material
    errors?: MaterialFormErrors
    submitLabel: string
    cancelTo?: string
}

const inputClass = `h-11 rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

export default function MaterialForm({
    material,
    errors: actionErrors,
    submitLabel,
    cancelTo
}: MaterialFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const { errors, onChange, onBlur } = useFieldErrors(MaterialFieldsSchema.entries, actionErrors)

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
                    defaultValue={material?.code}
                    placeholder="Ej. AC-CMAL3004LR"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.code)}
                    aria-describedby="code-help code-error"
                    className={`${inputClass} font-mono`}
                />
                <FieldError
                    id="code-error"
                    messages={errors?.code}
                    help={`Único, se guarda en mayúsculas. ${CODE_HELP}.`}
                    helpId="code-help"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="description" className="text-sm font-semibold">
                    Descripción
                </label>
                <input
                    id="description"
                    name="description"
                    defaultValue={material?.description ?? ""}
                    autoComplete="off"
                    aria-invalid={Boolean(errors?.description)}
                    aria-describedby="description-help description-error"
                    className={inputClass}
                />
                <FieldError
                    id="description-error"
                    messages={errors?.description}
                    help="Opcional"
                    helpId="description-help"
                />
            </div>

            <label className="flex items-center gap-2.5 text-sm">
                <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked={material?.isActive ?? true}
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

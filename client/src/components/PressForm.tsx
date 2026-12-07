import { LockClosedIcon } from "@heroicons/react/24/outline"
import { Form, Link, useNavigation } from "react-router"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { MAX_PRESS_NUMBER, PressFieldsSchema, type Press } from "../types/press"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

export type PressFormErrors = {
    number?: string[]
    notes?: string[]
}

type PressFormProps = {
    press?: Press
    // How many open or closed orders use it: with any, its number stays, as their lots carry it
    orderCount?: number
    errors?: PressFormErrors
    submitLabel: string
    cancelTo?: string
    // A free number to suggest, like the one after the last press
    suggestedNumber?: number
}

const fieldClass = `rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

export default function PressForm({
    press,
    orderCount = 0,
    errors: actionErrors,
    submitLabel,
    cancelTo,
    suggestedNumber
}: PressFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const { errors, onChange, onBlur } = useFieldErrors(PressFieldsSchema.entries, actionErrors)
    const numberLocked = orderCount > 0

    return (
        <Form
            method="post"
            noValidate
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <div className="flex flex-col gap-1.5">
                <label htmlFor="number" className="flex items-center gap-1.5 text-sm font-semibold">
                    Número
                    {numberLocked ? (
                        <LockClosedIcon
                            className="size-3.5 text-ink-soft"
                            strokeWidth={2}
                            aria-label="fijo"
                        />
                    ) : (
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    )}
                </label>
                <input
                    id="number"
                    name="number"
                    inputMode="numeric"
                    defaultValue={press?.number}
                    placeholder={suggestedNumber ? `Ej. ${suggestedNumber}` : undefined}
                    autoComplete="off"
                    // Read-only, not disabled: it still goes with the form
                    readOnly={numberLocked}
                    data-autofocus={numberLocked ? undefined : true}
                    aria-required="true"
                    aria-invalid={Boolean(errors?.number)}
                    aria-describedby="number-help number-error"
                    className={`h-11 read-only:cursor-not-allowed read-only:border-line read-only:bg-page read-only:text-ink-soft read-only:focus:ring-0 ${fieldClass}`}
                />
                <FieldError
                    id="number-error"
                    messages={errors?.number}
                    help={
                        numberLocked
                            ? `Fijo: la prensa está en ${orderCount === 1 ? "1 orden" : `${orderCount} órdenes`} y sus lotes lo llevan.`
                            : `Del 1 al ${MAX_PRESS_NUMBER}. Único.`
                    }
                    helpId="number-help"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="notes" className="text-sm font-semibold">
                    Notas
                </label>
                <textarea
                    id="notes"
                    name="notes"
                    rows={2}
                    defaultValue={press?.notes ?? ""}
                    // With the number locked, typing starts here
                    data-autofocus={numberLocked ? true : undefined}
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
                    defaultChecked={press?.isActive ?? true}
                    className="size-4.5 accent-accent"
                />
                Activa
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

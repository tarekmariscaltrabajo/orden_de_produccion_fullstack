import { useCallback, useState, type FocusEvent, type FormEvent } from "react"
import { safeParse, type GenericSchema } from "valibot"

export type FieldErrors<K extends string> = Partial<Record<K, string[]>>

type FieldElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

// The errors of a form while the user types, checked with the same rules the action uses.
// An error shows when the user leaves a field with something wrong, or when the form is saved,
// and goes away as soon as the field is right. An empty field is only flagged on saving
export function useFieldErrors<K extends string>(
    fields: Partial<Record<K, GenericSchema>>,
    fromAction?: FieldErrors<K>
) {
    const [errors, setErrors] = useState<FieldErrors<K>>(fromAction ?? {})

    // Each answer of the action replaces the errors on screen
    const [lastFromAction, setLastFromAction] = useState(fromAction)
    if (fromAction !== lastFromAction) {
        setLastFromAction(fromAction)
        setErrors(fromAction ?? {})
    }

    function setError(name: K, messages: string[] | undefined) {
        setErrors((current) => ({ ...current, [name]: messages }) as FieldErrors<K>)
    }

    function check(name: K, value: string) {
        const result = safeParse(fields[name] as GenericSchema, value)
        return result.success ? undefined : [result.issues[0].message]
    }

    function fieldOf(event: FormEvent<HTMLFormElement>) {
        const target = event.target as FieldElement
        return Object.hasOwn(fields, target.name)
            ? { name: target.name as K, value: target.value }
            : undefined
    }

    // A field with an error is checked again on every change. An error from the server,
    // like a folio in use, also goes away once the field changes
    function onChange(event: FormEvent<HTMLFormElement>) {
        const field = fieldOf(event)
        if (field && errors[field.name]) {
            setError(field.name, check(field.name, field.value))
        }
    }

    // Leaving a field with something written checks it
    function onBlur(event: FocusEvent<HTMLFormElement>) {
        const field = fieldOf(event)
        if (field && !errors[field.name] && field.value.trim() !== "") {
            setError(field.name, check(field.name, field.value))
        }
    }

    // For a field the app fills in itself, which sends no change event
    const clearError = useCallback((name: K) => {
        setErrors((current) => ({ ...current, [name]: undefined }) as FieldErrors<K>)
    }, [])

    return { errors, onChange, onBlur, clearError }
}

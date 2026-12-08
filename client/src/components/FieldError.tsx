import { ExclamationCircleIcon } from "@heroicons/react/20/solid"
import type { ReactNode } from "react"

type FieldErrorProps = {
    id: string
    messages?: ReactNode[]
    help?: ReactNode
    helpId?: string
}

// The field's first error. While it lasts it takes the place of the help line,
// so the field keeps its height
export default function FieldError({ id, messages, help, helpId }: FieldErrorProps) {
    if (messages?.length) {
        return (
            <p
                id={id}
                className="flex items-start gap-1.5 text-[13px] leading-snug font-semibold text-error"
            >
                <ExclamationCircleIcon className="mt-px size-4 shrink-0" aria-hidden="true" />
                <span>{messages[0]}</span>
            </p>
        )
    }

    if (help) {
        return (
            <p id={helpId} className="text-xs text-ink-soft">
                {help}
            </p>
        )
    }

    return null
}

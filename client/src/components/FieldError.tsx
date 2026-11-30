import { ExclamationTriangleIcon } from "@heroicons/react/24/outline"

type FieldErrorProps = {
    id: string
    messages?: string[]
}

export default function FieldError({ id, messages }: FieldErrorProps) {
    if (!messages?.length) {
        return null
    }

    return (
        <p
            id={id}
            className="flex items-center gap-2 rounded-lg border border-warning bg-warning-bg px-2.5 py-1.5 text-sm font-semibold text-warning-text"
        >
            <ExclamationTriangleIcon className="size-4.5 shrink-0 text-warning" strokeWidth={2.5} />
            {messages[0]}
        </p>
    )
}

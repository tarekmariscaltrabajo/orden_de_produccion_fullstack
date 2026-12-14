import type { ReactNode } from "react"
import { Form, useLocation } from "react-router"

// Signs out whoever is in, and the next person comes back to this same screen
export default function ChangePersonForm({
    className,
    children
}: {
    className: string
    children: ReactNode
}) {
    const { pathname, search } = useLocation()
    return (
        <Form method="post" action={`/salir?volver=${encodeURIComponent(pathname + search)}`}>
            <button type="submit" className={className}>
                {children}
            </button>
        </Form>
    )
}

import type { ReactNode } from "react"
import { ExclamationCircleIcon } from "@heroicons/react/20/solid"

// The screens before the app: the menu's dark color all around, and a white card in the middle
export function SignInFrame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-nav px-5 py-8">
            <p className="text-lg font-bold text-white">Órdenes de Producción</p>
            <div className="w-full max-w-90 rounded-2xl bg-white px-6 py-7">{children}</div>
            <div className="text-center text-[13px] leading-normal text-nav-text">{footer}</div>
        </main>
    )
}

// The one line that says what went wrong, under the fields in red. Its place is always there, so
// the keys below do not move under the finger when it shows
export function SignInErrorLine({ id, message }: { id: string; message?: string }) {
    return (
        <p
            id={id}
            role="alert"
            className="-my-1 flex min-h-5 items-center justify-center gap-2 text-sm font-semibold text-error"
        >
            {message && (
                <>
                    <ExclamationCircleIcon className="size-5 shrink-0" aria-hidden="true" />
                    {message}
                </>
            )}
        </p>
    )
}

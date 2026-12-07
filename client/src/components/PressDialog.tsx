import { useEffect, useRef, type ReactNode } from "react"
import { XMarkIcon } from "@heroicons/react/24/outline"
import { Link, useNavigate } from "react-router"

type PressDialogProps = {
    title: string
    // Where closing goes: the cards, with the same filter
    closeTo: string
    children: ReactNode
}

// A press opens in a modal over its cards. The modal has its own address, so closing it is
// going back to the cards: the X, Cancelar, Esc or the browser's back button
export default function PressDialog({ title, closeTo, children }: PressDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const navigate = useNavigate()

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog || dialog.open) return
        dialog.showModal()
        // The dialog would focus the X, its first control: start on the number instead
        dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus()
    }, [])

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="press-dialog-title"
            onCancel={(event) => {
                event.preventDefault()
                navigate(closeTo)
            }}
            className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                    <h2 id="press-dialog-title" className="text-lg font-bold">
                        {title}
                    </h2>
                    <Link
                        to={closeTo}
                        aria-label="Cerrar"
                        title="Cerrar"
                        className="-my-2 -mr-2 inline-flex size-11 items-center justify-center rounded-lg text-ink-soft hover:bg-page transition-colors active:bg-line"
                    >
                        <XMarkIcon className="size-5" strokeWidth={2} aria-hidden="true" />
                    </Link>
                </div>
                {children}
            </div>
        </dialog>
    )
}

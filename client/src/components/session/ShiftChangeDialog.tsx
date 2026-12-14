import { useEffect, useRef, useState } from "react"
import type { SignedInUser } from "../../types/user"
import { firstName } from "../../utils/person"
import { isShiftOver, startShift } from "../../utils/session"
import { plantTime, suggestedShift } from "../../utils/shift"
import ChangePersonForm from "./ChangePersonForm"

const CHECK_EVERY_MS = 15_000
// Somebody in the middle of a form is left to finish, unless they stopped this long ago
const STILL_WRITING_MS = 2 * 60 * 1000

// Whether somebody is filling in a form that saves something, or has a dialog open
function useIsCapturing() {
    const form = useRef<HTMLFormElement>(null)
    const lastUsed = useRef(0)
    useEffect(() => {
        function onUse(event: Event) {
            lastUsed.current = Date.now()
            if (event.type !== "input") return
            const written = (event.target as Element).closest("form")
            if (written?.method === "post") form.current = written
        }
        const events = ["input", "pointerdown", "keydown"]
        for (const name of events) document.addEventListener(name, onUse)
        return () => {
            for (const name of events) document.removeEventListener(name, onUse)
        }
    }, [])

    // A form that was saved, or left, is not on the page any more
    return () =>
        Date.now() - lastUsed.current < STILL_WRITING_MS &&
        Boolean(form.current?.isConnected || document.querySelector("dialog[open]"))
}

// At 7:30 and 15:30 it asks who goes on, so one shift does not capture with the other's name
export default function ShiftChangeDialog({ user }: { user: SignedInUser }) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const [isOpen, setIsOpen] = useState(false)
    const isCapturing = useIsCapturing()

    // The timer reads the latest check, so it is not restarted on every render. Once open, it
    // stays until it is answered, here or on another tab
    const check = useRef(() => {})
    useEffect(() => {
        check.current = () => setIsOpen(isShiftOver() && (isOpen || !isCapturing()))
    })
    useEffect(() => {
        const run = () => check.current()
        run()
        const timer = setInterval(run, CHECK_EVERY_MS)
        window.addEventListener("storage", run)
        document.addEventListener("visibilitychange", run)
        return () => {
            clearInterval(timer)
            window.removeEventListener("storage", run)
            document.removeEventListener("visibilitychange", run)
        }
    }, [])

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (isOpen && !dialog.open) dialog.showModal()
        if (!isOpen && dialog.open) dialog.close()
    }, [isOpen])

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="shift-change-title"
            // It asks for an answer: Esc is none. If the browser closes it anyway, it comes back
            onCancel={(event) => event.preventDefault()}
            onClose={() => setIsOpen(false)}
            className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {isOpen && (
                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1">
                        <h2 id="shift-change-title" className="text-lg font-bold">
                            ¿Quién sigue?
                        </h2>
                        <p className="text-sm text-ink-soft">
                            Son las {plantTime()}. Ya es el turno {suggestedShift()}.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        <ChangePersonForm className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white">
                            Entrar
                        </ChangePersonForm>
                        <button
                            type="button"
                            onClick={() => {
                                startShift()
                                setIsOpen(false)
                            }}
                            className="btn-secondary h-11 cursor-pointer rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            Sigo siendo {firstName(user.name)}
                        </button>
                    </div>
                </div>
            )}
        </dialog>
    )
}

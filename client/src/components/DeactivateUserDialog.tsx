import { useEffect, useRef } from "react"
import { Form } from "react-router"

type DeactivateUserDialogProps = {
    name: string
    open: boolean
    onClose: () => void
}

// Asks before putting somebody out of the app
export default function DeactivateUserDialog({ name, open, onClose }: DeactivateUserDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) dialog.showModal()
        if (!open && dialog.open) dialog.close()
    }, [open])

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            aria-labelledby="deactivate-user-title"
            className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-6 backdrop:bg-ink/40"
        >
            {open && (
                <Form method="post" onSubmit={onClose} className="flex flex-col gap-4">
                    <input type="hidden" name="intent" value="deactivate" />
                    <h2 id="deactivate-user-title" className="text-lg font-bold">
                        Desactivar a {name}
                    </h2>
                    <p className="text-sm text-ink-soft">
                        Ya no podrá entrar; si está dentro en algún equipo, sale en ese momento. Lo
                        que hizo sigue con su nombre. Se puede volver a activar.
                    </p>
                    <div className="flex justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn-secondary h-11 cursor-pointer rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn-danger h-11 cursor-pointer rounded-lg bg-error px-4 text-sm font-semibold text-white"
                        >
                            Desactivar
                        </button>
                    </div>
                </Form>
            )}
        </dialog>
    )
}

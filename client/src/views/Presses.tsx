import { PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline"
import { Form, Link, Outlet, useLoaderData, useSubmit } from "react-router"
import { useCan } from "../hooks/useCan"
import type { pressesLoader } from "../loaders/pressLoaders"
import type { PressListItem } from "../types/press"

export type PressDialogContext = {
    // Where the modals go back to: the cards, with the same filter
    backTo: string
    suggestedNumber: number
}

// How many active dies run on a press, in words
function dieCountText(count: number) {
    if (count === 0) return "Sin troqueles todavía"
    return `${count} ${count === 1 ? "troquel" : "troqueles"}`
}

// The number leads, big, the way it is painted on the press, so a card is found from afar.
// The card only shows the press: its pencil opens it to edit, for whoever can.
// min-w-0 lets a card shrink to its column, so long notes get cut instead of widening it
function PressCard({ press, editTo }: { press: PressListItem; editTo?: string }) {
    const faded = press.isActive ? "" : "opacity-60"
    // Below the line go two rows, the dies and the notes or the inactive tag, so most cards
    // line up. Only an inactive press with notes needs a third row, and its line goes up
    const threeRows = !press.isActive && Boolean(press.notes)
    return (
        <article
            aria-label={`Prensa ${press.number}`}
            className="flex h-75 min-w-0 flex-col rounded-xl border border-line bg-white px-4 pt-2 pb-3.5"
        >
            <div className="flex min-h-11 items-center justify-between gap-2">
                <span className={`text-xs font-bold tracking-widest text-ink-soft ${faded}`}>
                    PRENSA
                </span>
                {editTo && (
                    <Link
                        to={editTo}
                        aria-label={`Editar prensa ${press.number}`}
                        title="Editar"
                        className="-mr-2 inline-flex size-11 items-center justify-center rounded-lg text-accent hover:bg-accent-soft transition-colors active:bg-stock"
                    >
                        <PencilSquareIcon className="size-5" strokeWidth={2} aria-hidden="true" />
                    </Link>
                )}
            </div>
            <span
                className={`text-[104px] leading-[0.95] font-bold tracking-tighter text-ink ${faded}`}
            >
                {press.number}
            </span>
            <div
                className={`mt-auto flex min-w-0 flex-col gap-1.5 border-t border-line pt-3 ${
                    threeRows ? "h-21" : "h-14"
                } ${faded}`}
            >
                <span
                    className={`text-[13px] ${press.dieCount === 0 ? "text-warning-text" : "text-ink"}`}
                >
                    {dieCountText(press.dieCount)}
                </span>
                {press.notes && (
                    <span title={press.notes} className="truncate text-xs text-ink-soft">
                        {press.notes}
                    </span>
                )}
                {!press.isActive && (
                    <span className="self-start rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-semibold text-warning-text">
                        Inactiva
                    </span>
                )}
            </div>
        </article>
    )
}

// The presses are few, so they go in cards across the whole width. A new press and the
// editing of one open in a modal over the cards
export default function Presses() {
    const { presses, includeInactive } = useLoaderData<typeof pressesLoader>()
    const submit = useSubmit()
    const canEdit = useCan()("manage_catalogs")

    const search = includeInactive ? "?inactivos=1" : ""
    const backTo = `/catalogos/prensas${search}`
    const lastNumber = Math.max(0, ...presses.map((press) => press.number))
    const context: PressDialogContext = {
        backTo,
        suggestedNumber: Math.min(lastNumber + 1, 99)
    }

    const activeCount = presses.filter((press) => press.isActive).length
    const countText = `${activeCount} ${activeCount === 1 ? "prensa activa" : "prensas activas"}`

    return (
        <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-bold">Prensas</h2>
                    <p role="status" className="text-sm text-ink-soft">
                        {countText} · dónde puede correr cada troquel
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <Form method="get">
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                name="inactivos"
                                value="1"
                                defaultChecked={includeInactive}
                                onChange={(event) =>
                                    submit(event.currentTarget.form, { replace: true })
                                }
                                className="size-4.5 accent-accent"
                            />
                            Mostrar inactivas
                        </label>
                    </Form>
                    {canEdit && (
                        <Link
                            to={`/catalogos/prensas/nueva${search}`}
                            className="btn-primary flex h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white"
                        >
                            <PlusIcon className="size-4.5" strokeWidth={2.2} aria-hidden="true" />
                            Nueva prensa
                        </Link>
                    )}
                </div>
            </div>

            {presses.length === 0 ? (
                <p className="rounded-lg border border-line bg-white p-5 text-sm text-ink-soft">
                    Todavía no hay prensas registradas.
                </p>
            ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
                    {presses.map((press) => (
                        <li key={press.id} className="grid min-w-0">
                            <PressCard
                                press={press}
                                editTo={
                                    canEdit
                                        ? `/catalogos/prensas/${press.id}/editar${search}`
                                        : undefined
                                }
                            />
                        </li>
                    ))}
                </ul>
            )}

            <p className="rounded-lg border border-line bg-white px-3 py-2.5 text-xs text-ink-soft">
                Una prensa sin troqueles no se podrá elegir al crear una orden.
            </p>

            <Outlet context={context} />
        </section>
    )
}

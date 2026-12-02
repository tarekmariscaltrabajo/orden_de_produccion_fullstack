import { PlusIcon } from "@heroicons/react/24/outline"
import {
    Form,
    Link,
    Outlet,
    useLoaderData,
    useLocation,
    useMatch,
    useNavigation,
    useSubmit
} from "react-router"
import type { pressesLoader } from "../loaders/pressLoaders"
import type { PressListItem } from "../types/press"

export type PressPanelContext = {
    // Where the panels go back to: the cards, with the same filter
    backTo: string
    suggestedNumber: number
}

// min-w-0 lets a card shrink to its column, so long notes get cut instead of widening it
const cardClass =
    "flex min-h-28 min-w-0 flex-col gap-1.5 rounded-xl border px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"

// How many active dies run on a press, in words
function dieCountText(count: number) {
    if (count === 0) return "Sin troqueles todavía"
    return `${count} ${count === 1 ? "troquel" : "troqueles"}`
}

type PressCardProps = { press: PressListItem; isSelected: boolean; to: string }

function PressCard({ press, isSelected, to }: PressCardProps) {
    const dies = dieCountText(press.dieCount)
    return (
        <Link
            to={to}
            aria-current={isSelected ? "true" : undefined}
            aria-label={`Prensa ${press.number}, ${dies.toLowerCase()}${press.isActive ? "" : ", inactiva"}`}
            className={`${cardClass} ${
                isSelected
                    ? "border-accent bg-accent-soft ring-1 ring-accent"
                    : "border-line bg-white hover:border-line-strong"
            } ${press.isActive ? "" : "opacity-60"}`}
        >
            <span
                className={`text-xs font-semibold ${isSelected ? "text-accent" : "text-ink-soft"}`}
            >
                Prensa
            </span>
            <span className={`text-4xl leading-none font-bold ${isSelected ? "text-accent" : ""}`}>
                {press.number}
            </span>
            <span
                className={`text-[13px] ${press.dieCount === 0 ? "text-warning-text" : "text-ink"}`}
            >
                {dies}
            </span>
            {press.notes && (
                <span title={press.notes} className="truncate text-xs text-ink-soft">
                    {press.notes}
                </span>
            )}
            {!press.isActive && (
                <span className="mt-auto self-start rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-semibold text-warning-text">
                    Inactiva
                </span>
            )}
        </Link>
    )
}

// The presses are few, so they go in cards. A card opens its press in the panel on the
// right; with none open, the panel holds the form for a new press
export default function Presses() {
    const { presses, includeInactive } = useLoaderData<typeof pressesLoader>()
    const location = useLocation()
    const navigation = useNavigation()
    const submit = useSubmit()
    const editing = useMatch("/catalogos/prensas/:id/editar")
    const selectedId = editing ? Number(editing.params.id) : undefined

    const search = includeInactive ? "?inactivos=1" : ""
    const backTo = `/catalogos/prensas${search}`
    const lastNumber = Math.max(0, ...presses.map((press) => press.number))
    const context: PressPanelContext = {
        backTo,
        suggestedNumber: Math.min(lastNumber + 1, 99)
    }

    // Opening another press dims only the panel, which is what changes
    const isOpeningPanel =
        navigation.state === "loading" &&
        navigation.location.pathname.startsWith("/catalogos/prensas") &&
        navigation.location.pathname !== location.pathname

    const activeCount = presses.filter((press) => press.isActive).length
    const countText = `${activeCount} ${activeCount === 1 ? "prensa activa" : "prensas activas"}`

    return (
        <div className="flex flex-wrap items-start gap-5">
            <section className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold">Prensas</h2>
                        <p role="status" className="text-sm text-ink-soft">
                            {countText} · dónde puede correr cada troquel
                        </p>
                    </div>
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
                </div>

                {presses.length === 0 && (
                    <p className="rounded-lg border border-line bg-white p-5 text-sm text-ink-soft">
                        Todavía no hay prensas registradas.
                    </p>
                )}

                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]">
                    {presses.map((press) => (
                        <li key={press.id} className="grid min-w-0">
                            <PressCard
                                press={press}
                                isSelected={press.id === selectedId}
                                to={`/catalogos/prensas/${press.id}/editar${search}`}
                            />
                        </li>
                    ))}
                    <li className="grid min-w-0">
                        <Link
                            to={backTo}
                            aria-current={selectedId === undefined ? "true" : undefined}
                            className={`${cardClass} items-center justify-center border-dashed text-sm font-semibold text-accent ${
                                selectedId === undefined
                                    ? "border-accent bg-accent-soft"
                                    : "border-line-strong hover:bg-white"
                            }`}
                        >
                            <PlusIcon className="size-5.5" strokeWidth={2} aria-hidden="true" />
                            Nueva prensa
                        </Link>
                    </li>
                </ul>
            </section>

            <aside
                aria-busy={isOpeningPanel}
                className={`flex min-w-0 flex-[1_1_320px] flex-col gap-4 rounded-xl border border-line bg-white p-5 transition-opacity ${
                    isOpeningPanel ? "opacity-50" : ""
                }`}
            >
                <Outlet context={context} />
            </aside>
        </div>
    )
}

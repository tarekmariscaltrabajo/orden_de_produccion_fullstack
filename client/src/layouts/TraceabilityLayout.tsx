import { useEffect, useId, useState, type KeyboardEvent } from "react"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { Form, Outlet, useFetcher, useNavigate, useNavigation, useSearchParams } from "react-router"
import type { traceSuggestLoader } from "../loaders/traceabilityLoaders"
import type { TraceMatch } from "../types/traceability"
import { describeMatch, recognize, traceAddress } from "../utils/trace"

// The suggestions follow the text once the user stops typing for a moment
const SUGGEST_AFTER_MS = 200

// The search stays on top while the chains below change: whatever opens from a chain keeps
// what it is in the field
export default function TraceabilityLayout() {
    const [searchParams] = useSearchParams()
    const search = searchParams.get("buscar") ?? ""
    const navigation = useNavigation()
    const isLoading =
        navigation.state === "loading" && navigation.location.pathname.startsWith("/trazabilidad")

    return (
        <section className="flex flex-col gap-5">
            {/* The title row is as tall as the buttons of the other screens, so the title, the
                search and what is below sit where they sit there */}
            <div className="flex flex-col gap-1">
                <div className="flex min-h-11 items-center">
                    <h1 className="text-3xl font-bold">Trazabilidad</h1>
                </div>
                <p className="text-sm text-ink-soft">
                    Del acero al producto terminado, hacia atrás o hacia adelante
                </p>
            </div>

            {/* A new search in the address resets the field to it */}
            <SearchField key={search} search={search} />

            <div
                aria-busy={isLoading}
                className={isLoading ? "opacity-50 transition-opacity" : "transition-opacity"}
            >
                <Outlet />
            </div>
        </section>
    )
}

// The search, with what starts like the text, or contains it, in a list under the field while
// it is typed. With the arrows and Enter, or a click or tap, a suggestion opens its chain;
// Enter alone searches the text as it is
function SearchField({ search }: { search: string }) {
    const navigate = useNavigate()
    const listId = useId()
    const [value, setValue] = useState(search)
    const [isOpen, setIsOpen] = useState(false)
    const [active, setActive] = useState(-1)
    const guess = recognize(value)

    const fetcher = useFetcher<typeof traceSuggestLoader>()
    const loadSuggestions = fetcher.load
    const text = value.trim()
    useEffect(() => {
        if (!isOpen || !text) return
        const timer = setTimeout(
            () => loadSuggestions(`/trazabilidad/sugerencias?buscar=${encodeURIComponent(text)}`),
            SUGGEST_AFTER_MS
        )
        return () => clearTimeout(timer)
    }, [isOpen, text, loadSuggestions])

    // Only the answer for the text on screen; while the next one comes, the last one stays
    const suggestions: TraceMatch[] = text ? (fetcher.data?.suggestions ?? []) : []
    const isSearching = fetcher.state === "loading" || fetcher.data?.search !== text
    const showList = isOpen && Boolean(text) && (suggestions.length > 0 || !isSearching)

    function pick(match: TraceMatch) {
        const { value: picked } = describeMatch(match)
        setValue(picked)
        setIsOpen(false)
        setActive(-1)
        navigate(traceAddress(match, picked))
    }

    function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            if (!isOpen) {
                setIsOpen(true)
                return
            }
            if (suggestions.length === 0) return
            const step = event.key === "ArrowDown" ? 1 : -1
            setActive((current) => (current + step + suggestions.length) % suggestions.length)
        } else if (event.key === "Enter" && showList && suggestions[active]) {
            // Opens the suggestion instead of searching the text
            event.preventDefault()
            pick(suggestions[active])
        } else if (event.key === "Escape" && isOpen) {
            event.preventDefault()
            setIsOpen(false)
            setActive(-1)
        }
    }

    return (
        <Form
            method="get"
            action="/trazabilidad"
            role="search"
            onSubmit={() => setIsOpen(false)}
            className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5"
        >
            <div className="flex flex-wrap items-end gap-3">
                <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
                    <label htmlFor="buscar" className="text-sm font-semibold">
                        Buscar
                    </label>
                    <div className="relative flex items-center">
                        <MagnifyingGlassIcon
                            className="pointer-events-none absolute left-3 size-4.5 text-ink-soft"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        <input
                            id="buscar"
                            name="buscar"
                            type="search"
                            role="combobox"
                            aria-autocomplete="list"
                            aria-expanded={showList}
                            aria-controls={listId}
                            aria-activedescendant={
                                showList && suggestions[active] ? `${listId}-${active}` : undefined
                            }
                            value={value}
                            onChange={(event) => {
                                setValue(event.target.value)
                                setIsOpen(true)
                                setActive(-1)
                            }}
                            onFocus={() => setIsOpen(true)}
                            onClick={() => setIsOpen(true)}
                            onBlur={() => {
                                setIsOpen(false)
                                setActive(-1)
                            }}
                            onKeyDown={onKeyDown}
                            maxLength={50}
                            autoComplete="off"
                            placeholder="Buscar por folio, subfolio, lote, orden, factura o número de parte"
                            className="h-11 w-full rounded-lg border border-line-strong bg-white pr-3 pl-10 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                        />
                        {showList && (
                            <ul
                                id={listId}
                                role="listbox"
                                aria-label="Sugerencias"
                                className="absolute inset-x-0 top-full z-10 mt-1.5 max-h-96 overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-md"
                            >
                                {suggestions.length === 0 ? (
                                    <li className="px-3.5 py-3 text-sm text-ink-soft">
                                        Nada empieza así ni lo contiene.
                                    </li>
                                ) : (
                                    suggestions.map((match, index) => {
                                        const { kind, value: shown, detail } = describeMatch(match)
                                        return (
                                            <li
                                                key={`${match.kind}-${shown}-${detail}`}
                                                id={`${listId}-${index}`}
                                                role="option"
                                                aria-selected={index === active}
                                                // Keeps the focus in the field, so it does not close first
                                                onMouseDown={(event) => event.preventDefault()}
                                                onClick={() => pick(match)}
                                                onMouseEnter={() => setActive(index)}
                                                className={`flex min-h-11 cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3.5 py-2 text-sm ${
                                                    index === active ? "bg-accent-soft" : ""
                                                }`}
                                            >
                                                <span className="w-32 shrink-0 text-[11px] font-bold tracking-wide text-accent uppercase">
                                                    {kind}
                                                </span>
                                                <span className="font-mono font-semibold">
                                                    {shown}
                                                </span>
                                                <span className="min-w-0 truncate text-ink-soft">
                                                    {detail}
                                                </span>
                                            </li>
                                        )
                                    })
                                )}
                                <li
                                    role="presentation"
                                    className="border-t border-line px-3.5 pt-2 pb-1.5 text-xs text-ink-soft"
                                >
                                    Folio, subfolio, orden y lote por su inicio; factura y número de
                                    parte por cualquier parte. Enter busca el texto completo.
                                </li>
                            </ul>
                        )}
                    </div>
                </div>
                {guess && (
                    <span aria-live="polite" className="flex h-11 items-center">
                        <span className="rounded-full bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">
                            {guess}
                        </span>
                    </span>
                )}
                <button
                    type="submit"
                    className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-white"
                >
                    Buscar
                </button>
            </div>
        </Form>
    )
}

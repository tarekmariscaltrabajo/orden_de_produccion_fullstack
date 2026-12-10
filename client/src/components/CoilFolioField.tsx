import { Fragment, useEffect, useId, useState, type KeyboardEvent } from "react"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { useFetcher } from "react-router"
import type { coilOptionsLoader } from "../loaders/orderLoaders"
import type { CoilOption } from "../types/order"
import { formatNumber } from "../utils/format"
import CoilStatusBadge from "./CoilStatusBadge"
import { invalidField } from "./fieldStyles"

type CoilFolioFieldProps = {
    value: string
    onChange: (value: string) => void
    dieId: string
    // The material of the picked die, if it has one: its coils come first
    dieMaterialCode?: string
    invalid: boolean
    describedBy: string
    // Tells the form when the list opens or closes
    onListToggle: (open: boolean) => void
}

// The suggestions follow the text once the user stops typing for a moment
const SEARCH_AFTER_MS = 200

const inputClass = `h-11 w-full rounded-lg border border-line-strong bg-white pr-3 pl-10 font-mono text-[15px] font-semibold focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

// The folio of the coil, typed or picked from a list under the field. The list shows the
// coils a new order can take for what is typed: the start of the folio or part of the
// material's code. With the arrows and Enter, or a click or tap, a coil fills the folio.
// The list pushes what is below it down instead of floating: the field is near the end of
// the page, and a floating list would hang past it
export default function CoilFolioField({
    value,
    onChange,
    dieId,
    dieMaterialCode,
    invalid,
    describedBy,
    onListToggle
}: CoilFolioFieldProps) {
    const listId = useId()
    const [isOpen, setIsOpen] = useState(false)
    const [active, setActive] = useState(-1)

    const fetcher = useFetcher<typeof coilOptionsLoader>()
    const loadOptions = fetcher.load
    const search = value.trim()
    useEffect(() => {
        if (!isOpen) return
        const timer = setTimeout(() => {
            const params = new URLSearchParams()
            if (search) params.set("search", search)
            if (dieId) params.set("dieId", dieId)
            loadOptions(`/ordenes/nueva/rollos?${params}`)
        }, SEARCH_AFTER_MS)
        return () => clearTimeout(timer)
    }, [isOpen, search, dieId, loadOptions])

    // Only the answer for the text on screen; while the next one comes, the last one stays
    const options: CoilOption[] = fetcher.data?.options ?? []
    const isSearching = fetcher.state === "loading" || fetcher.data?.search !== search
    // A folio typed in full that is already the only option needs no list
    const onlyItself = options.length === 1 && String(options[0].folio) === search
    const showList = isOpen && !onlyItself && (options.length > 0 || !isSearching)
    useEffect(() => onListToggle(showList), [showList, onListToggle])

    // With a die of a material, the list goes in two groups, each with its heading: its
    // coils, then the others, that need an authorization. The API sends them in that order
    const grouped = Boolean(dieMaterialCode) && options.some((option) => option.otherMaterial)
    const headingBefore = (index: number) => {
        if (!grouped) return undefined
        const option = options[index]
        if (index === 0 && !option.otherMaterial) return "same"
        if (option.otherMaterial && (index === 0 || !options[index - 1].otherMaterial)) {
            return "other"
        }
        return undefined
    }

    function pick(option: CoilOption) {
        onChange(String(option.folio))
        setIsOpen(false)
        setActive(-1)
    }

    function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            if (!isOpen) {
                setIsOpen(true)
                return
            }
            if (options.length === 0) return
            const step = event.key === "ArrowDown" ? 1 : -1
            setActive((current) => (current + step + options.length) % options.length)
        } else if (event.key === "Enter" && showList && options[active]) {
            // Picks the coil instead of sending the form
            event.preventDefault()
            pick(options[active])
        } else if (event.key === "Escape" && isOpen) {
            event.preventDefault()
            setIsOpen(false)
            setActive(-1)
        }
    }

    return (
        <div className="max-w-105">
            <div className="relative max-w-65">
                <MagnifyingGlassIcon
                    className="pointer-events-none absolute top-3 left-3 size-5 text-ink-soft"
                    strokeWidth={2}
                    aria-hidden="true"
                />
                <input
                    id="coilFolio"
                    name="coilFolio"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={showList}
                    aria-controls={listId}
                    aria-activedescendant={
                        showList && options[active] ? `${listId}-${active}` : undefined
                    }
                    autoComplete="off"
                    value={value}
                    onChange={(event) => {
                        onChange(event.target.value)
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
                    aria-required="true"
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    className={inputClass}
                />
            </div>
            {showList && (
                <ul
                    id={listId}
                    role="listbox"
                    aria-label="Rollos que puede usar la orden"
                    className="mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-md"
                >
                    {options.length === 0 ? (
                        <li className="px-3.5 py-3 text-sm text-ink-soft">
                            Ningún rollo disponible coincide.
                        </li>
                    ) : (
                        options.map((option, index) => (
                            <Fragment key={option.id}>
                                {headingBefore(index) && (
                                    <li
                                        role="presentation"
                                        className={`px-3.5 pt-2 pb-1 text-xs font-semibold ${
                                            headingBefore(index) === "same"
                                                ? "text-success"
                                                : "border-t border-line text-warning-text"
                                        }`}
                                    >
                                        {headingBefore(index) === "same"
                                            ? `Material del troquel · ${dieMaterialCode}`
                                            : "Otro material · pide autorización"}
                                    </li>
                                )}
                                <li
                                    id={`${listId}-${index}`}
                                    role="option"
                                    aria-selected={index === active}
                                    // Keeps the focus in the field, so it does not close first
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={() => pick(option)}
                                    onMouseEnter={() => setActive(index)}
                                    // On a narrow screen the material goes to a second line
                                    className={`flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-0.5 px-3.5 py-2 text-sm sm:flex-nowrap ${
                                        index === active ? "bg-accent-soft" : ""
                                    }`}
                                >
                                    <span className="w-12 shrink-0 font-mono font-semibold sm:w-14">
                                        {option.folio}
                                    </span>
                                    <CoilStatusBadge status={option.status} />
                                    <span
                                        className={`order-last min-w-0 basis-full truncate font-mono text-[13px] sm:order-none sm:flex-1 sm:basis-0 ${
                                            option.otherMaterial
                                                ? "text-warning-text"
                                                : "text-ink-soft"
                                        }`}
                                    >
                                        {option.material.code}
                                    </span>
                                    <span className="ml-auto shrink-0 tabular-nums">
                                        {formatNumber(option.startWeightKg, 2)} kg
                                    </span>
                                </li>
                            </Fragment>
                        ))
                    )}
                    <li
                        role="presentation"
                        className="border-t border-line px-3.5 pt-2 pb-1.5 text-xs text-ink-soft"
                    >
                        {search
                            ? "Por el inicio del folio o por el material. Hasta 10."
                            : "Los folios más nuevos. Teclea para buscar."}
                    </li>
                </ul>
            )}
        </div>
    )
}

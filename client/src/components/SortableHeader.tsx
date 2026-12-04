import { Link, useLocation } from "react-router"
import {
    nextSortSearch,
    sortWords,
    type ListSort,
    type SortColumn,
    type SortDirection
} from "../utils/sort"

// The two arrows of a column: the lit one says which way it is sorted
function SortArrows({ direction }: { direction?: SortDirection }) {
    const tone = (lit: boolean) => (lit ? "fill-accent" : "fill-ink-soft/40")
    return (
        <svg aria-hidden="true" viewBox="0 0 10 14" className="h-3.5 w-2.5 shrink-0">
            <path d="M5 1.5 8.5 5.5h-7z" className={tone(direction === "asc")} />
            <path d="M5 12.5 1.5 8.5h7z" className={tone(direction === "desc")} />
        </svg>
    )
}

type SortableHeaderProps = {
    column: SortColumn
    sort: ListSort | undefined
    className: string
    align?: "left" | "right"
}

// A column title that sorts the list: its first way, then the other, then the usual order
export function SortableHeader({ column, sort, className, align = "left" }: SortableHeaderProps) {
    const { search } = useLocation()
    const direction = sort?.by === column.param ? sort.direction : undefined
    const next = nextSortSearch(search, column, sort)
    const nextSort = new URLSearchParams(next).get("sentido") as SortDirection | null
    const action = nextSort
        ? `Ordenar por ${column.label.toLowerCase()}: ${sortWords(column, nextSort)}`
        : "Volver al orden de siempre"
    const hint = column.note ? `${column.note}. ${action}` : action

    return (
        <th
            aria-sort={
                direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined
            }
            className={`${className} relative ${direction ? "text-accent" : ""}`}
        >
            {/* The whole cell takes the click: the link's ::before covers it. What lights up on
                hover reaches a little into the cell's padding and leaves a margin around it,
                and the title stays in line with the column below */}
            <Link
                to={next}
                preventScrollReset
                title={hint}
                className={`-mx-1 -my-1.5 flex w-[calc(100%+0.5rem)] items-center gap-1.5 rounded-md px-1 py-1.5 before:absolute before:inset-0 before:content-[''] focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:outline-none ${align === "right" ? "flex-row-reverse" : ""} ${direction ? "bg-accent-soft font-bold text-accent" : "font-semibold hover:bg-skeleton hover:text-ink"}`}
            >
                {/* A long title takes two lines on a narrow screen rather than losing its end */}
                <span
                    className={`leading-tight whitespace-normal ${align === "right" ? "text-right" : "text-left"}`}
                >
                    {column.label}
                </span>
                <SortArrows direction={direction} />
            </Link>
        </th>
    )
}

// Says how the list is sorted, with the way back to its usual order
export function SortNote({
    columns,
    sort,
    noun
}: {
    columns: readonly SortColumn[]
    sort: ListSort | undefined
    noun: string
}) {
    const { search } = useLocation()
    const column = columns.find((each) => each.param === sort?.by)
    if (!sort || !column) return null
    const params = new URLSearchParams(search)
    for (const name of ["ordenar", "sentido", "pagina"]) params.delete(name)
    const back = params.toString()

    return (
        <p className="text-sm text-ink-soft">
            {noun} por <strong className="text-ink">{column.label.toLowerCase()}</strong>,{" "}
            {sortWords(column, sort.direction)} ·{" "}
            <Link
                to={back ? `?${back}` : "?"}
                preventScrollReset
                className="font-semibold text-accent underline"
            >
                Volver al orden de siempre
            </Link>
        </p>
    )
}

// Keeps the sort when the filters are sent
export function SortInputs({ sort }: { sort: ListSort | undefined }) {
    if (!sort) return null
    return (
        <>
            <input type="hidden" name="ordenar" value={sort.by} />
            <input type="hidden" name="sentido" value={sort.direction} />
        </>
    )
}

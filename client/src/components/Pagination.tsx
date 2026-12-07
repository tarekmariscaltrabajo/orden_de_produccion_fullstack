import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline"
import type { ComponentType, SVGProps } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import type { Pagination as PaginationMeta } from "../types"
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "../utils/address"
import { formatNumber } from "../utils/format"
import { pageSlots } from "../utils/pages"

type PaginationProps = {
    meta: PaginationMeta
    // What the list shows, in plural: "rollos", "órdenes"
    noun: string
}

// The look of a page button. Without its display: the numbers hide on a narrow screen
const squareClass =
    "h-11 min-w-11 items-center justify-center rounded-lg border px-2 text-sm tabular-nums"
const linkClass = `btn-secondary ${squareClass} border-line-strong bg-white font-semibold`
const arrowClass = "inline-flex"
const numberClass = "hidden sm:inline-flex"

function Arrow({
    to,
    label,
    Icon
}: {
    to: string | undefined
    label: string
    Icon: ComponentType<SVGProps<SVGSVGElement>>
}) {
    const icon = <Icon className="size-4.5" strokeWidth={2} aria-hidden="true" />
    if (!to) {
        return (
            <span
                aria-disabled="true"
                aria-label={label}
                className={`${arrowClass} ${squareClass} cursor-not-allowed border-line bg-white text-ink-soft/40`}
            >
                {icon}
            </span>
        )
    }
    return (
        <Link to={to} aria-label={label} className={`${arrowClass} ${linkClass}`}>
            {icon}
        </Link>
    )
}

// The footer of a list: which rows it shows, how many per page, and the pages. The page and
// the rows per page live in the address with the filters and the sort, which stay
export default function Pagination({ meta, noun }: PaginationProps) {
    const location = useLocation()
    const navigate = useNavigate()
    const { page, limit, total, totalPages } = meta

    // Fewer rows than the smallest page: no size would make more than one
    if (total <= DEFAULT_PAGE_SIZE) return null

    function addressWith(change: (params: URLSearchParams) => void) {
        const params = new URLSearchParams(location.search)
        change(params)
        const query = params.toString()
        return query ? `?${query}` : "?"
    }

    const pageUrl = (to: number) =>
        addressWith((params) => {
            if (to === 1) params.delete("pagina")
            else params.set("pagina", String(to))
        })

    // Another size starts again on page 1, like a filter or a sort
    function changeSize(size: number) {
        navigate(
            addressWith((params) => {
                params.delete("pagina")
                if (size === DEFAULT_PAGE_SIZE) params.delete("filas")
                else params.set("filas", String(size))
            })
        )
    }

    const first = (page - 1) * limit + 1
    const last = Math.min(page * limit, total)

    return (
        <nav
            aria-label="Páginas"
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
        >
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <p className="text-sm text-ink-soft">
                    Mostrando{" "}
                    <strong className="text-ink tabular-nums">
                        {formatNumber(first)}–{formatNumber(last)}
                    </strong>{" "}
                    de <strong className="text-ink tabular-nums">{formatNumber(total)}</strong>{" "}
                    {noun}
                </p>
                {/* On a narrow screen there is no room: the usual 20 rows */}
                <label className="hidden items-center gap-2 text-sm text-ink-soft sm:flex">
                    Filas por página
                    <select
                        value={limit}
                        onChange={(event) => changeSize(Number(event.target.value))}
                        className="h-11 cursor-pointer rounded-lg border border-line-strong bg-white px-3 text-sm font-semibold text-ink focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                    >
                        {PAGE_SIZES.map((size) => (
                            <option key={size} value={size}>
                                {size}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                    <Arrow
                        to={page > 1 ? pageUrl(page - 1) : undefined}
                        label="Página anterior"
                        Icon={ChevronLeftIcon}
                    />
                    {/* On a narrow screen the numbers do not fit: just where the list is */}
                    <span className="px-2 text-sm text-ink-soft sm:hidden">
                        Página <strong className="text-ink tabular-nums">{page}</strong> de{" "}
                        <strong className="text-ink tabular-nums">{totalPages}</strong>
                    </span>
                    {pageSlots(page, totalPages).map((slot, index) =>
                        slot === "gap" ? (
                            <span
                                key={`gap-${index}`}
                                aria-hidden="true"
                                className={`${numberClass} w-7 justify-center text-sm text-ink-soft`}
                            >
                                …
                            </span>
                        ) : slot === page ? (
                            <span
                                key={slot}
                                aria-current="page"
                                aria-label={`Página ${slot}`}
                                className={`${squareClass} ${numberClass} border-accent bg-accent font-bold text-white`}
                            >
                                {slot}
                            </span>
                        ) : (
                            <Link
                                key={slot}
                                to={pageUrl(slot)}
                                aria-label={`Página ${slot}`}
                                className={`${linkClass} ${numberClass}`}
                            >
                                {slot}
                            </Link>
                        )
                    )}
                    <Arrow
                        to={page < totalPages ? pageUrl(page + 1) : undefined}
                        label="Página siguiente"
                        Icon={ChevronRightIcon}
                    />
                </div>
            )}
        </nav>
    )
}

// The rows per page go with a filter form, so a new search keeps them. The usual size stays
// out of the address
export function PageSizeInput({ limit }: { limit: number }) {
    if (limit === DEFAULT_PAGE_SIZE) return null
    return <input type="hidden" name="filas" value={limit} />
}

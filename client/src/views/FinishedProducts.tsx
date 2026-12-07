import { useCallback, useEffect, useState } from "react"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { Form, Link, useLoaderData, useSearchParams } from "react-router"
import MovementDialog from "../components/MovementDialog"
import Pagination from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { finishedProductSortColumns, columnOf, withSort } from "../utils/sort"
import { useFilterForm } from "../hooks/useFilterForm"
import { rowLinkClass, useRowLink } from "../hooks/useRowLink"
import type { finishedProductsLoader } from "../loaders/finishedProductLoaders"
import type { MovementKindToRecord } from "../actions/finishedProductActions"
import { movementKindLabels, type FinishedProductListItem } from "../types/finishedProduct"
import { positionLabels } from "../types/partNumber"
import { formatDay, formatNumber } from "../utils/format"

const fieldClass =
    "h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"

const stockChips = { "": "Todos", con: "Con existencia", sin: "Sin existencia" } as const

// The last movement in a few words: 01/12 · Producción 9912
function lastMovementText(item: FinishedProductListItem) {
    const last = item.lastMovement
    if (!last) return null
    const day = formatDay(last.day).slice(0, 5)
    return `${day} · ${movementKindLabels[last.kind]}${last.order ? ` ${last.order.number}` : ""}`
}

export default function FinishedProducts() {
    // A click anywhere on a row opens the part number's finished product
    const rowLink = useRowLink()
    const { list, filters, choices } = useLoaderData<typeof finishedProductsLoader>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(
        filters.search
    )
    // The home page's shortcut comes with ?registrar=salida: the exit dialog opens at once
    const [searchParams, setSearchParams] = useSearchParams()
    const [dialog, setDialog] = useState<MovementKindToRecord | null>(() =>
        searchParams.get("registrar") === "salida" ? "exit" : null
    )
    // Once opened, the address forgets it, so a reload or Back does not open it again
    useEffect(() => {
        if (searchParams.has("registrar")) {
            const next = new URLSearchParams(searchParams)
            next.delete("registrar")
            setSearchParams(next, { replace: true, preventScrollReset: true })
        }
    }, [searchParams, setSearchParams])
    const closeDialog = useCallback(() => setDialog(null), [])

    const stockParam = filters.stock === "with" ? "con" : filters.stock === "without" ? "sin" : ""
    const isFiltered = Boolean(filters.search || filters.stock)

    function pageUrl(page: number) {
        const params = new URLSearchParams()
        if (filters.search) params.set("buscar", filters.search)
        if (stockParam) params.set("existencia", stockParam)
        if (filters.includeInactive) params.set("inactivos", "1")
        withSort(params, filters.sort)
        params.set("pagina", String(page))
        return `?${params}`
    }

    const total = list.meta.total
    const countText = isFiltered
        ? total === 0
            ? "Ninguno coincide"
            : `${formatNumber(total)} ${total === 1 ? "coincide" : "coinciden"}`
        : `${formatNumber(total)} ${total === 1 ? "número de parte" : "números de parte"}`

    return (
        <section className="flex flex-col gap-5">
            {/* The subtitle has its own row: when it says how the list is sorted it is longer,
                and it must not push the buttons, and the table, down */}
            <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="text-3xl font-bold">Producto terminado</h1>
                    <div className="flex flex-wrap gap-2.5">
                        <button
                            type="button"
                            onClick={() => setDialog("adjustment")}
                            className="btn-secondary flex h-11 cursor-pointer items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            Ajustar existencia
                        </button>
                        <button
                            type="button"
                            onClick={() => setDialog("exit")}
                            className="btn-primary flex h-11 cursor-pointer items-center rounded-lg bg-accent px-4.5 text-sm font-semibold text-white"
                        >
                            Registrar salida
                        </button>
                    </div>
                </div>
                {filters.sort ? (
                    <SortNote
                        columns={finishedProductSortColumns}
                        sort={filters.sort}
                        noun="Ordenados"
                    />
                ) : (
                    <p className="text-sm text-ink-soft">
                        Las piezas que hay en el almacén de cada número de parte
                    </p>
                )}
            </div>

            <Form
                method="get"
                role="search"
                onSubmit={(event) => {
                    event.preventDefault()
                    submitFilters(event.currentTarget)
                }}
                className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5"
            >
                <SortInputs sort={filters.sort} />
                <div className="flex flex-wrap items-end gap-3">
                    <div className="flex min-w-0 flex-[2_1_280px] flex-col gap-1.5">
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
                                ref={searchRef}
                                id="buscar"
                                name="buscar"
                                type="search"
                                defaultValue={filters.search}
                                maxLength={50}
                                placeholder="Código o nombre del número de parte"
                                autoComplete="off"
                                onChange={(event) => submitWhileTyping(event.currentTarget.form!)}
                                className={`${fieldClass} pl-10`}
                            />
                        </div>
                    </div>
                    <label className="flex h-11 cursor-pointer items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            name="inactivos"
                            value="1"
                            defaultChecked={filters.includeInactive}
                            onChange={(event) => submitFilters(event.currentTarget.form!)}
                            className="size-4 accent-accent"
                        />
                        Mostrar inactivos
                    </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <fieldset className="flex flex-wrap gap-2">
                        <legend className="sr-only">Existencia</legend>
                        {(Object.keys(stockChips) as (keyof typeof stockChips)[]).map((value) => (
                            <label key={value} className="cursor-pointer">
                                <input
                                    type="radio"
                                    name="existencia"
                                    value={value}
                                    defaultChecked={stockParam === value}
                                    onChange={(event) => submitFilters(event.currentTarget.form!)}
                                    className="peer sr-only"
                                />
                                <span className="btn-chip flex h-9 items-center rounded-full border border-line-strong bg-white px-3.5 text-sm font-medium peer-checked:border-ink peer-checked:bg-ink peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40">
                                    {stockChips[value]}
                                </span>
                            </label>
                        ))}
                    </fieldset>
                    <p role="status" className="text-sm text-ink-soft">
                        {countText}
                    </p>
                </div>
            </Form>

            <div
                aria-busy={isReloadingList}
                className={`flex flex-col gap-4 transition-opacity ${isReloadingList ? "opacity-50" : ""}`}
            >
                {list.data.length === 0 ? (
                    <p className="rounded-xl border border-line bg-white p-6 text-sm text-ink-soft">
                        {isFiltered
                            ? "Ningún número de parte coincide con los filtros."
                            : "Todavía no hay números de parte."}
                    </p>
                ) : (
                    <div className="overflow-x-auto rounded-xl border border-line bg-white">
                        <table className="w-full min-w-200 table-fixed text-sm">
                            <thead>
                                <tr className="bg-page text-left text-xs text-ink-soft">
                                    <SortableHeader
                                        column={columnOf(finishedProductSortColumns, "codigo")}
                                        sort={filters.sort}
                                        className="w-[30%] border-b border-line py-2.5 pr-2 pl-4"
                                    />
                                    <SortableHeader
                                        column={columnOf(finishedProductSortColumns, "troquel")}
                                        sort={filters.sort}
                                        className="w-[24%] border-b border-line px-2 py-2.5"
                                    />
                                    <SortableHeader
                                        column={columnOf(finishedProductSortColumns, "existencia")}
                                        sort={filters.sort}
                                        className="w-[12%] border-b border-line px-2 py-2.5 text-right"
                                        align="right"
                                    />
                                    <SortableHeader
                                        column={columnOf(finishedProductSortColumns, "abiertas")}
                                        sort={filters.sort}
                                        className="w-[12%] border-b border-line px-2 py-2.5 text-right"
                                        align="right"
                                    />
                                    <SortableHeader
                                        column={columnOf(finishedProductSortColumns, "movimiento")}
                                        sort={filters.sort}
                                        className="w-[22%] border-b border-line py-2.5 pr-4 pl-4"
                                    />
                                </tr>
                            </thead>
                            <tbody>
                                {list.data.map((item) => (
                                    <tr
                                        key={item.id}
                                        {...rowLink(`/producto-terminado/${item.id}`)}
                                        className={`border-b border-line last:border-b-0 ${rowLinkClass} ${item.isActive ? "" : "text-ink-soft"}`}
                                    >
                                        <td className="py-2.5 pr-2 pl-4">
                                            <Link
                                                to={`/producto-terminado/${item.id}`}
                                                title={item.code}
                                                className="block truncate font-mono font-semibold text-accent hover:underline"
                                            >
                                                {item.code}
                                            </Link>
                                            <span
                                                title={item.name}
                                                className="block truncate text-xs text-ink-soft"
                                            >
                                                {item.name}
                                                {item.isActive ? "" : " · inactivo"}
                                            </span>
                                        </td>
                                        <td className="px-2 py-2.5">
                                            {item.die ? (
                                                <span className="flex min-w-0 items-center gap-2">
                                                    <span
                                                        title={item.die.name}
                                                        className="truncate font-mono text-[13px]"
                                                    >
                                                        {item.die.name}
                                                    </span>
                                                    {item.position && (
                                                        <span className="shrink-0 rounded-md bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-bold text-accent">
                                                            {positionLabels[item.position]}
                                                        </span>
                                                    )}
                                                </span>
                                            ) : (
                                                <span className="text-ink-soft">Sin troquel</span>
                                            )}
                                        </td>
                                        <td
                                            className={`px-2 py-2.5 text-right text-base font-bold tabular-nums ${item.stockPieces === 0 ? "text-ink-soft" : ""}`}
                                        >
                                            {formatNumber(item.stockPieces)}
                                        </td>
                                        <td className="px-2 py-2.5 text-right tabular-nums">
                                            {item.openPieces > 0 ? (
                                                formatNumber(item.openPieces)
                                            ) : (
                                                <span className="text-ink-soft">—</span>
                                            )}
                                        </td>
                                        <td className="truncate py-2.5 pr-4 pl-4 text-[13px]">
                                            {lastMovementText(item) ?? (
                                                <span className="text-ink-soft">
                                                    Sin movimientos
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <Pagination
                    page={list.meta.page}
                    totalPages={list.meta.totalPages}
                    pageUrl={pageUrl}
                />
                <p className="text-[13px] text-ink-soft">
                    “En órdenes abiertas” son las piezas buenas que ya se capturaron pero todavía no
                    entran: entran al cerrar la orden.
                </p>
            </div>

            <MovementDialog
                kind={dialog ?? "exit"}
                choices={choices}
                open={dialog !== null}
                onClose={closeDialog}
            />
        </section>
    )
}

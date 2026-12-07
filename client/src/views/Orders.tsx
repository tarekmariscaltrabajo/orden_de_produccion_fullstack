import { MagnifyingGlassIcon, PlusIcon } from "@heroicons/react/24/outline"
import { Form, Link, useLoaderData } from "react-router"
import OrderStatusBadge from "../components/OrderStatusBadge"
import Pagination from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { useFilterForm } from "../hooks/useFilterForm"
import { rowLinkClass, useRowLink } from "../hooks/useRowLink"
import type { ordersLoader } from "../loaders/orderLoaders"
import { ORDER_STATUSES, type OrderStatus } from "../types/order"
import { positionLabels } from "../types/partNumber"
import { formatDay, formatNumber } from "../utils/format"
import { orderSortColumns, withSort } from "../utils/sort"

const fieldClass =
    "h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"

// The chips say the status in plural. Without one, every order but the inactive ones
const statusChips: Record<OrderStatus | "", string> = {
    "": "Todas",
    open: "Abiertas",
    closed: "Cerradas",
    inactive: "Dadas de baja"
}

// Fixed shares of the width, in the order of the columns
const orderWidths = [
    "w-[10%]",
    "w-[9%]",
    "w-[12%]",
    "w-[13%]",
    "w-[19%]",
    "w-[11%]",
    "w-[14%]",
    "w-[12%]"
]

export default function Orders() {
    // A click anywhere on a row opens the order
    const rowLink = useRowLink()
    const { orders, presses, filters } = useLoaderData<typeof ordersLoader>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(
        filters.search
    )

    const isFiltered = Boolean(
        filters.search || filters.status || filters.pressId || filters.dateFrom || filters.dateTo
    )

    function pageUrl(page: number) {
        const params = new URLSearchParams()
        if (filters.search) params.set("buscar", filters.search)
        if (filters.pressId) params.set("prensa", String(filters.pressId))
        if (filters.dateFrom) params.set("desde", filters.dateFrom)
        if (filters.dateTo) params.set("hasta", filters.dateTo)
        if (filters.status) params.set("estado", filters.status)
        withSort(params, filters.sort)
        params.set("pagina", String(page))
        return `?${params}`
    }

    const total = orders.meta.total
    const countText = isFiltered
        ? total === 0
            ? "Ninguna orden coincide"
            : `${formatNumber(total)} ${total === 1 ? "orden coincide" : "órdenes coinciden"}`
        : `${formatNumber(total)} ${total === 1 ? "orden" : "órdenes"}`

    // Empties every filter in place, so the inputs match the address, and shows every order
    function clearFilters(form: HTMLFormElement) {
        for (const element of Array.from(form.elements)) {
            if (element instanceof HTMLInputElement && element.type === "hidden") {
                // The sort is not a filter: it stays
                continue
            } else if (element instanceof HTMLInputElement && element.type === "radio") {
                element.checked = element.value === ""
            } else if (
                element instanceof HTMLInputElement ||
                element instanceof HTMLSelectElement
            ) {
                element.value = ""
            }
        }
        submitFilters(form)
    }

    return (
        <section className="flex flex-col gap-5">
            {/* The subtitle has its own row: when it says how the list is sorted it is longer,
                and it must not push the button, and the table, down */}
            <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="text-3xl font-bold">Órdenes</h1>
                    <Link
                        to="/ordenes/nueva"
                        className="btn-primary flex h-11 items-center gap-2 rounded-lg bg-accent px-4.5 text-sm font-semibold text-white"
                    >
                        <PlusIcon className="size-4.5" strokeWidth={2.5} aria-hidden="true" />
                        Nueva orden
                    </Link>
                </div>
                {filters.sort ? (
                    <SortNote columns={orderSortColumns} sort={filters.sort} noun="Ordenadas" />
                ) : (
                    <p className="text-sm text-ink-soft">
                        Las órdenes de producción, de la más nueva a la más vieja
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
                <div className="flex flex-wrap gap-3">
                    <div className="flex min-w-0 flex-[2_1_260px] flex-col gap-1.5">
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
                                placeholder="Número, lote o folio del rollo"
                                autoComplete="off"
                                onChange={(event) => submitWhileTyping(event.currentTarget.form!)}
                                className={`${fieldClass} pl-10`}
                            />
                        </div>
                    </div>
                    <div className="flex min-w-0 flex-[1_1_160px] flex-col gap-1.5">
                        <label htmlFor="prensa" className="text-sm font-semibold">
                            Prensa
                        </label>
                        <select
                            id="prensa"
                            name="prensa"
                            defaultValue={filters.pressId ?? ""}
                            onChange={(event) => submitFilters(event.currentTarget.form!)}
                            className={fieldClass}
                        >
                            <option value="">Todas</option>
                            {presses.map((press) => (
                                <option key={press.id} value={press.id}>
                                    Prensa {press.number}
                                    {press.isActive ? "" : " (inactiva)"}
                                </option>
                            ))}
                        </select>
                    </div>
                    <fieldset className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
                        <legend className="mb-1.5 text-sm font-semibold">Creada entre</legend>
                        <div className="flex items-center gap-2">
                            <input
                                type="date"
                                name="desde"
                                aria-label="Desde"
                                defaultValue={filters.dateFrom}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className={`${fieldClass} min-w-0`}
                            />
                            <span className="text-sm text-ink-soft">y</span>
                            <input
                                type="date"
                                name="hasta"
                                aria-label="Hasta"
                                defaultValue={filters.dateTo}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className={`${fieldClass} min-w-0`}
                            />
                        </div>
                    </fieldset>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <fieldset className="flex flex-wrap gap-2">
                        <legend className="sr-only">Estado</legend>
                        {(["", ...ORDER_STATUSES] as const).map((status) => (
                            <label key={status} className="cursor-pointer">
                                <input
                                    type="radio"
                                    name="estado"
                                    value={status}
                                    defaultChecked={(filters.status ?? "") === status}
                                    onChange={(event) => submitFilters(event.currentTarget.form!)}
                                    className="peer sr-only"
                                />
                                <span className="btn-chip flex h-9 items-center rounded-full border border-line-strong bg-white px-3.5 text-sm font-medium peer-checked:border-ink peer-checked:bg-ink peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40">
                                    {statusChips[status]}
                                </span>
                            </label>
                        ))}
                    </fieldset>
                    <div className="flex items-center gap-3">
                        {isFiltered && (
                            <button
                                type="button"
                                onClick={(event) => clearFilters(event.currentTarget.form!)}
                                className="cursor-pointer text-sm font-semibold text-accent hover:underline active:opacity-70"
                            >
                                Quitar filtros
                            </button>
                        )}
                        <p role="status" className="text-sm text-ink-soft">
                            {countText}
                        </p>
                    </div>
                </div>
            </Form>

            <div
                aria-busy={isReloadingList}
                className={`flex flex-col gap-4 transition-opacity ${isReloadingList ? "opacity-50" : ""}`}
            >
                {orders.data.length === 0 ? (
                    <p className="rounded-xl border border-line bg-white p-6 text-sm text-ink-soft">
                        {isFiltered
                            ? "Ninguna orden coincide con los filtros."
                            : "Todavía no hay órdenes."}
                    </p>
                ) : (
                    <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
                        {/* Fixed shares of the width keep the columns still, whatever the rows show */}
                        <table className="w-full min-w-225 table-fixed text-sm whitespace-nowrap">
                            <thead>
                                <tr className="bg-page text-left text-xs text-ink-soft">
                                    {orderSortColumns.map((column, i) => (
                                        <SortableHeader
                                            key={column.param}
                                            column={column}
                                            sort={filters.sort}
                                            align={column.param === "meta" ? "right" : "left"}
                                            className={`${orderWidths[i]} border-b border-line py-2.5 ${
                                                i === 0
                                                    ? "pr-2 pl-4"
                                                    : column.param === "estado"
                                                      ? "px-2 pl-4"
                                                      : "px-2"
                                            } ${column.param === "meta" ? "text-right" : ""}`}
                                        />
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {orders.data.map((order) => (
                                    <tr
                                        key={order.id}
                                        {...rowLink(`/ordenes/${order.id}`)}
                                        className={`border-b border-line last:border-b-0 ${rowLinkClass} ${
                                            order.status === "inactive" ? "text-ink-soft" : ""
                                        }`}
                                    >
                                        <td className="truncate py-2.5 pr-2 pl-4 font-mono text-[15px] font-semibold">
                                            <Link
                                                to={`/ordenes/${order.id}`}
                                                aria-label={`Ver orden ${order.number}`}
                                                title={String(order.number)}
                                                className={
                                                    order.status === "inactive"
                                                        ? "text-ink-soft hover:underline"
                                                        : "text-accent hover:underline"
                                                }
                                            >
                                                {order.number}
                                            </Link>
                                        </td>
                                        <td className="px-2 py-2.5 tabular-nums">
                                            {formatDay(order.orderDate)}
                                        </td>
                                        <td className="truncate px-2 py-2.5 font-mono">
                                            {order.lot}
                                        </td>
                                        <td className="px-2 py-2.5">
                                            <span className="block truncate font-mono font-semibold">
                                                {order.subfolio}
                                            </span>
                                            <span
                                                title={order.coil.material.code}
                                                className="block truncate font-mono text-xs text-ink-soft"
                                            >
                                                {order.coil.material.code}
                                            </span>
                                        </td>
                                        <td
                                            title={order.die.name}
                                            className="truncate px-2 py-2.5 font-mono text-[13px]"
                                        >
                                            {order.die.name}
                                        </td>
                                        <td className="px-2 py-2.5">
                                            <span className="text-[15px] font-bold">
                                                {order.press.number}
                                            </span>{" "}
                                            <span className="text-ink-soft">· T{order.shift}</span>
                                        </td>
                                        <td className="px-2 py-2.5 text-right text-[13px]">
                                            {order.parts.map((part) => (
                                                <span
                                                    key={part.id}
                                                    title={part.partNumber.code}
                                                    className="flex justify-end gap-2"
                                                >
                                                    <span className="text-ink-soft">
                                                        {positionLabels[part.position]}
                                                    </span>
                                                    <span className="font-semibold tabular-nums">
                                                        {formatNumber(part.goalPieces)}
                                                    </span>
                                                </span>
                                            ))}
                                        </td>
                                        <td
                                            className="px-2 py-2.5 pl-4"
                                            title={order.inactiveReason ?? undefined}
                                        >
                                            <OrderStatusBadge status={order.status} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <Pagination
                    page={orders.meta.page}
                    totalPages={orders.meta.totalPages}
                    pageUrl={pageUrl}
                />
            </div>
        </section>
    )
}

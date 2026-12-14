import { MagnifyingGlassIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline"
import { Form, Link, useLoaderData } from "react-router"
import { useCan } from "../hooks/useCan"
import CoilStatusBadge from "../components/CoilStatusBadge"
import Pagination, { PageSizeInput } from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { useFilterForm } from "../hooks/useFilterForm"
import { rowLinkClass, useRowLink } from "../hooks/useRowLink"
import type { coilsLoader } from "../loaders/coilLoaders"
import { COIL_STATUSES, coilStatusLabels, type CoilListItem } from "../types/coil"
import { formatGrossWeight, formatNumber } from "../utils/format"
import { coilSortColumns, columnOf } from "../utils/sort"

const fieldClass =
    "h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"

// The steel a coil has for its next order. While an order has it on a press, its weight is
// known only when that order closes: it says which press, and leads to the order
function Available({ coil }: { coil: CoilListItem }) {
    if (coil.openOrder) {
        return (
            <Link
                to={`/ordenes/${coil.openOrder.id}`}
                title={`Orden ${coil.openOrder.number}`}
                className="font-semibold text-accent underline"
            >
                En prensa {coil.openOrder.pressNumber}
            </Link>
        )
    }
    if (coil.availableKg === null) return <>—</>
    return <span className="font-semibold">{formatNumber(coil.availableKg, 2)}</span>
}

export default function Coils() {
    const { coils, materials, suppliers, filters } = useLoaderData<typeof coilsLoader>()
    const can = useCan()
    // A click anywhere on a row opens the coil
    const rowLink = useRowLink()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(
        filters.search
    )

    const isFiltered = Boolean(
        filters.search ||
        filters.status ||
        filters.materialId ||
        filters.supplierId ||
        filters.registeredFrom ||
        filters.registeredTo
    )

    const total = coils.meta.total
    const countText = isFiltered
        ? total === 0
            ? "Ningún rollo coincide"
            : `${formatNumber(total)} ${total === 1 ? "rollo coincide" : "rollos coinciden"}`
        : `${formatNumber(total)} ${total === 1 ? "rollo" : "rollos"}`

    // Empties every filter in place, so the inputs match the address, and shows every coil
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
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-sm text-ink-soft">Aceros</p>
                        <h1 className="text-3xl font-bold">Rollos de acero</h1>
                    </div>
                    {can("manage_coils") && (
                        <Link
                            to="/aceros/rollos/nuevo"
                            className="btn-primary flex h-11 items-center gap-2 rounded-lg bg-accent px-4.5 text-sm font-semibold text-white"
                        >
                            <PlusIcon className="size-4.5" strokeWidth={2.5} aria-hidden="true" />
                            Registrar rollo
                        </Link>
                    )}
                </div>
                {filters.sort ? (
                    <SortNote columns={coilSortColumns} sort={filters.sort} noun="Ordenados" />
                ) : (
                    <p className="text-sm text-ink-soft">Del folio más nuevo al más viejo</p>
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
                <PageSizeInput limit={coils.meta.limit} />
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
                                placeholder="Folio, factura o número de rollo"
                                autoComplete="off"
                                onChange={(event) => submitWhileTyping(event.currentTarget.form!)}
                                className={`${fieldClass} pl-10`}
                            />
                        </div>
                    </div>
                    <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
                        <label htmlFor="material" className="text-sm font-semibold">
                            Material
                        </label>
                        <select
                            id="material"
                            name="material"
                            defaultValue={filters.materialId ?? ""}
                            onChange={(event) => submitFilters(event.currentTarget.form!)}
                            className={`${fieldClass} font-mono`}
                        >
                            <option value="">Todos</option>
                            {materials.map((material) => (
                                <option key={material.id} value={material.id}>
                                    {material.code}
                                    {material.isActive ? "" : " (inactivo)"}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
                        <label htmlFor="proveedor" className="text-sm font-semibold">
                            Proveedor
                        </label>
                        <select
                            id="proveedor"
                            name="proveedor"
                            defaultValue={filters.supplierId ?? ""}
                            onChange={(event) => submitFilters(event.currentTarget.form!)}
                            className={fieldClass}
                        >
                            <option value="">Todos</option>
                            {suppliers.map((supplier) => (
                                <option key={supplier.id} value={supplier.id}>
                                    {supplier.name}
                                    {supplier.isActive ? "" : " (inactivo)"}
                                </option>
                            ))}
                        </select>
                    </div>
                    <fieldset className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
                        <legend className="mb-1.5 text-sm font-semibold">Registrado entre</legend>
                        <div className="flex items-center gap-2">
                            <input
                                type="date"
                                name="desde"
                                aria-label="Desde"
                                defaultValue={filters.registeredFrom}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className={`${fieldClass} min-w-0`}
                            />
                            <span className="text-sm text-ink-soft">y</span>
                            <input
                                type="date"
                                name="hasta"
                                aria-label="Hasta"
                                defaultValue={filters.registeredTo}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className={`${fieldClass} min-w-0`}
                            />
                        </div>
                    </fieldset>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <fieldset className="flex flex-wrap gap-2">
                        <legend className="sr-only">Estado</legend>
                        {["", ...COIL_STATUSES].map((status) => (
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
                                    {status
                                        ? coilStatusLabels[status as keyof typeof coilStatusLabels]
                                        : "Todos"}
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
                {coils.data.length === 0 ? (
                    <p className="rounded-xl border border-line bg-white p-6 text-sm text-ink-soft">
                        {isFiltered
                            ? "Ningún rollo coincide con los filtros."
                            : "Todavía no hay rollos registrados."}
                    </p>
                ) : (
                    <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
                        {/* Fixed shares of the width keep the columns still, whatever the rows show. From 1024px
                            the largest gross weight, 7065.0000000000, fits; below, the table slides */}
                        <table className="w-full min-w-256 table-fixed text-sm whitespace-nowrap">
                            <thead>
                                <tr className="bg-page text-left text-xs text-ink-soft">
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "folio")}
                                        sort={filters.sort}
                                        className="w-[7%] border-b border-line px-2 py-2.5"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "material")}
                                        sort={filters.sort}
                                        className="w-[13.5%] border-b border-line px-2 py-2.5"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "factura")}
                                        sort={filters.sort}
                                        className="w-[9%] border-b border-line px-2 py-2.5"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "rollo")}
                                        sort={filters.sort}
                                        className="w-[12.25%] border-b border-line px-2 py-2.5"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "peso")}
                                        sort={filters.sort}
                                        className="w-[9%] border-b border-line px-2 py-2.5 text-right"
                                        align="right"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "disponible")}
                                        sort={filters.sort}
                                        className="w-[11.25%] border-b border-line px-2 py-2.5 text-right"
                                        align="right"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "gross")}
                                        sort={filters.sort}
                                        className="w-[13.5%] border-b border-line px-2 py-2.5 text-right"
                                        align="right"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "ordenes")}
                                        sort={filters.sort}
                                        className="w-[10.5%] border-b border-line px-2 py-2.5 text-right"
                                        align="right"
                                    />
                                    <SortableHeader
                                        column={columnOf(coilSortColumns, "estado")}
                                        sort={filters.sort}
                                        className="w-[10%] border-b border-line px-2 py-2.5"
                                    />
                                    {can("manage_coils") && (
                                        <th className="w-[4%] border-b border-line py-3">
                                            <span className="sr-only">Editar</span>
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {coils.data.map((coil) => {
                                    const isInactive = coil.status === "inactive"
                                    return (
                                        <tr
                                            key={coil.id}
                                            {...rowLink(`/aceros/rollos/${coil.id}`)}
                                            className={`border-b border-line last:border-b-0 ${rowLinkClass} ${isInactive ? "text-ink-soft" : ""}`}
                                        >
                                            <td className="truncate px-2 py-3 font-mono font-semibold">
                                                {/* The row opens the coil too; the folio is the link a
                                                    keyboard reaches */}
                                                <Link
                                                    to={`/aceros/rollos/${coil.id}`}
                                                    className="text-accent hover:underline"
                                                >
                                                    {coil.folio}
                                                </Link>
                                            </td>
                                            <td
                                                title={coil.material.code}
                                                className="truncate px-2 py-3 font-mono"
                                            >
                                                {coil.material.code}
                                            </td>
                                            <td
                                                title={
                                                    coil.supplier
                                                        ? `${coil.invoice} · ${coil.supplier.name}`
                                                        : coil.invoice
                                                }
                                                className="truncate px-2 py-3"
                                            >
                                                {coil.invoice}
                                            </td>
                                            <td
                                                title={coil.coilNumber}
                                                className="truncate px-2 py-3"
                                            >
                                                {coil.coilNumber}
                                            </td>
                                            <td className="px-2 py-3 text-right tabular-nums">
                                                {formatNumber(coil.weightKg, 2)}
                                            </td>
                                            <td className="truncate px-2 py-3 text-right tabular-nums">
                                                <Available coil={coil} />
                                            </td>
                                            <td className="px-2 py-3 text-right tabular-nums">
                                                {formatGrossWeight(coil.grossWeightKg)}
                                            </td>
                                            <td className="px-2 py-3 text-right tabular-nums">
                                                {coil.orderCount}
                                                {coil.openOrder && (
                                                    <span className="text-xs text-ink-soft">
                                                        {coil.orderCount === 1
                                                            ? " abierta"
                                                            : " · 1 abierta"}
                                                    </span>
                                                )}
                                            </td>
                                            <td
                                                className="px-2 py-3"
                                                title={coil.inactiveReason ?? undefined}
                                            >
                                                <CoilStatusBadge status={coil.status} />
                                            </td>
                                            {can("manage_coils") && (
                                                <td className="py-1 pr-1 text-right">
                                                    <Link
                                                        to={`/aceros/rollos/${coil.id}/editar`}
                                                        aria-label={`Editar rollo ${coil.folio}`}
                                                        title="Editar"
                                                        className="inline-flex size-8 items-center justify-center rounded-lg text-accent hover:bg-accent-soft transition-colors active:bg-stock"
                                                    >
                                                        <PencilSquareIcon
                                                            className="size-5"
                                                            strokeWidth={2}
                                                            aria-hidden="true"
                                                        />
                                                    </Link>
                                                </td>
                                            )}
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <Pagination meta={coils.meta} noun="rollos" />
            </div>
        </section>
    )
}

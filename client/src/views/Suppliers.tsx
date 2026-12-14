import { useState } from "react"
import { CheckCircleIcon, MagnifyingGlassIcon, PencilSquareIcon } from "@heroicons/react/24/outline"
import { Form, Link, useActionData, useLoaderData } from "react-router"
import { useCan } from "../hooks/useCan"
import { useFilterForm } from "../hooks/useFilterForm"
import type { newSupplierAction } from "../actions/supplierActions"
import SupplierForm from "../components/SupplierForm"
import Pagination, { PageSizeInput } from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { supplierSortColumns, columnOf } from "../utils/sort"
import StatusBadge from "../components/StatusBadge"
import type { suppliersLoader } from "../loaders/supplierLoaders"

export default function Suppliers() {
    const { suppliers, includeInactive, search, sort } = useLoaderData<typeof suppliersLoader>()
    const canEdit = useCan()("manage_catalogs")
    const actionData = useActionData<typeof newSupplierAction>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(search)
    const created = actionData && "created" in actionData ? actionData.created : undefined
    const errors = actionData && "errors" in actionData ? actionData.errors : undefined

    // A new key empties the form, only after a supplier is saved: an error keeps what was typed
    const [formKey, setFormKey] = useState(0)
    const [lastCreatedId, setLastCreatedId] = useState<number>()
    if (created && created.id !== lastCreatedId) {
        setLastCreatedId(created.id)
        setFormKey(formKey + 1)
    }

    const total = suppliers.meta.total
    const countText = search
        ? total === 0
            ? "Ningún proveedor coincide"
            : `${total} ${total === 1 ? "proveedor coincide" : "proveedores coinciden"}`
        : `${total} ${total === 1 ? "proveedor" : "proveedores"}`

    return (
        <div className="flex flex-wrap items-start gap-5">
            <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                <Form
                    method="get"
                    role="search"
                    onSubmit={(event) => {
                        event.preventDefault()
                        submitFilters(event.currentTarget)
                    }}
                    className="flex flex-col gap-4"
                >
                    <SortInputs sort={sort} />
                    <PageSizeInput limit={suppliers.meta.limit} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold">Proveedores</h2>
                            {sort ? (
                                <SortNote
                                    columns={supplierSortColumns}
                                    sort={sort}
                                    noun="Ordenados"
                                />
                            ) : (
                                <p className="text-sm text-ink-soft">
                                    Quién vende el acero: se elige junto a la factura del rollo
                                </p>
                            )}
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                name="inactivos"
                                value="1"
                                defaultChecked={includeInactive}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className="size-4.5 accent-accent"
                            />
                            Mostrar inactivos
                        </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <label htmlFor="buscar" className="sr-only">
                            Buscar proveedor
                        </label>
                        <div className="relative flex min-w-0 flex-[1_1_280px] items-center">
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
                                defaultValue={search}
                                maxLength={100}
                                placeholder="Buscar por nombre o notas"
                                autoComplete="off"
                                onChange={(event) => submitWhileTyping(event.currentTarget.form!)}
                                className="h-11 w-full rounded-lg border border-line-strong bg-white pr-3 pl-10 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                            />
                        </div>
                        {/* Always shown and at a fixed width, so the search box keeps its size */}
                        <p
                            role="status"
                            className="ml-auto w-44 shrink-0 text-right text-sm text-ink-soft"
                        >
                            {countText}
                        </p>
                    </div>
                </Form>

                <div
                    aria-busy={isReloadingList}
                    className={`flex flex-col gap-4 transition-opacity ${isReloadingList ? "opacity-50" : ""}`}
                >
                    {suppliers.data.length === 0 ? (
                        <p className="rounded-lg border border-line bg-page p-5 text-sm text-ink-soft">
                            {search
                                ? `Ningún proveedor coincide con «${search}».`
                                : "Todavía no hay proveedores registrados."}
                        </p>
                    ) : (
                        <div className="relative overflow-x-auto rounded-lg border border-line">
                            {/* Fixed shares of the width keep the columns still, whatever the rows show */}
                            <table className="w-full min-w-140 table-fixed text-sm whitespace-nowrap">
                                <thead>
                                    <tr className="bg-page text-left text-xs text-ink-soft">
                                        <SortableHeader
                                            column={columnOf(supplierSortColumns, "nombre")}
                                            sort={sort}
                                            className="w-[32%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(supplierSortColumns, "notas")}
                                            sort={sort}
                                            className="border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(supplierSortColumns, "rollos")}
                                            sort={sort}
                                            className="w-[13%] border-b border-line px-3 py-2.5 text-right"
                                            align="right"
                                        />
                                        <SortableHeader
                                            column={columnOf(supplierSortColumns, "estado")}
                                            sort={sort}
                                            className="w-[15%] border-b border-line px-3 py-2.5"
                                        />
                                        {canEdit && (
                                            <th className="w-[10%] border-b border-line px-3 py-2.5">
                                                <span className="sr-only">Acciones</span>
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {suppliers.data.map((supplier) => (
                                        <tr
                                            key={supplier.id}
                                            className="border-b border-line last:border-b-0"
                                        >
                                            <td
                                                title={supplier.name}
                                                className={`truncate px-3 py-2.5 font-semibold ${
                                                    supplier.isActive ? "" : "text-ink-soft"
                                                }`}
                                            >
                                                {supplier.name}
                                            </td>
                                            <td
                                                title={supplier.notes ?? undefined}
                                                className="truncate px-3 py-2.5 text-ink-soft"
                                            >
                                                {supplier.notes ?? "—"}
                                            </td>
                                            <td className="px-3 py-2.5 text-right tabular-nums">
                                                {supplier.coilCount > 0 ? (
                                                    <Link
                                                        to={`/aceros/rollos?proveedor=${supplier.id}`}
                                                        aria-label={`Ver los rollos de ${supplier.name}`}
                                                        className="font-semibold text-accent underline-offset-2 hover:underline"
                                                    >
                                                        {supplier.coilCount}
                                                    </Link>
                                                ) : (
                                                    <span className="text-ink-soft">0</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <StatusBadge isActive={supplier.isActive} />
                                            </td>
                                            {canEdit && (
                                                <td className="px-3 py-1 text-right">
                                                    <Link
                                                        to={`/catalogos/proveedores/${supplier.id}/editar`}
                                                        aria-label={`Editar ${supplier.name}`}
                                                        title="Editar"
                                                        className="inline-flex size-9 items-center justify-center rounded-lg text-accent hover:bg-accent-soft transition-colors active:bg-stock"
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
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <Pagination meta={suppliers.meta} noun="proveedores" />
                </div>
            </div>

            {canEdit && (
                <aside className="flex min-w-0 flex-[1_1_350px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <h2 className="text-lg font-bold">Nuevo proveedor</h2>
                    {created && (
                        <p
                            role="status"
                            className="flex items-center gap-2 rounded-lg bg-success-bg px-3 py-2 text-sm text-success"
                        >
                            <CheckCircleIcon className="size-5 shrink-0" strokeWidth={2} />
                            Se guardó <span className="font-semibold">{created.name}</span>
                        </p>
                    )}
                    <SupplierForm key={formKey} errors={errors} submitLabel="Guardar" />
                    <p className="rounded-lg bg-page px-3 py-2.5 text-xs text-ink-soft">
                        Como los materiales, un proveedor no se borra: se desactiva, y sus rollos lo
                        conservan.
                    </p>
                </aside>
            )}
        </div>
    )
}

import { useState } from "react"
import { CheckCircleIcon, MagnifyingGlassIcon, PencilSquareIcon } from "@heroicons/react/24/outline"
import { Form, Link, useActionData, useLoaderData } from "react-router"
import CatalogLink from "../components/CatalogLink"
import { useCan } from "../hooks/useCan"
import { useFilterForm } from "../hooks/useFilterForm"
import type { newMaterialAction } from "../actions/materialActions"
import MaterialForm from "../components/MaterialForm"
import Pagination, { PageSizeInput } from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { materialSortColumns, columnOf } from "../utils/sort"
import StatusBadge from "../components/StatusBadge"
import type { materialsLoader } from "../loaders/materialLoaders"

export default function Materials() {
    const { materials, includeInactive, search, sort } = useLoaderData<typeof materialsLoader>()
    const canEdit = useCan()("manage_catalogs")
    const actionData = useActionData<typeof newMaterialAction>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(search)
    const created = actionData && "created" in actionData ? actionData.created : undefined
    const errors = actionData && "errors" in actionData ? actionData.errors : undefined

    // A new key empties the form, only after a material is saved: an error keeps what was typed
    const [formKey, setFormKey] = useState(0)
    const [lastCreatedId, setLastCreatedId] = useState<number>()
    if (created && created.id !== lastCreatedId) {
        setLastCreatedId(created.id)
        setFormKey(formKey + 1)
    }

    const total = materials.meta.total
    const countText = search
        ? total === 0
            ? "Ningún material coincide"
            : `${total} ${total === 1 ? "material coincide" : "materiales coinciden"}`
        : `${total} ${total === 1 ? "material" : "materiales"}`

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
                    <PageSizeInput limit={materials.meta.limit} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold">Materiales</h2>
                            {sort ? (
                                <SortNote
                                    columns={materialSortColumns}
                                    sort={sort}
                                    noun="Ordenados"
                                />
                            ) : (
                                <p className="text-sm text-ink-soft">
                                    Los tipos de acero que se eligen al registrar un rollo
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
                            Buscar material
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
                                maxLength={50}
                                placeholder="Buscar por código o descripción"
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
                    {materials.data.length === 0 ? (
                        <p className="rounded-lg border border-line bg-page p-5 text-sm text-ink-soft">
                            {search
                                ? `Ningún material coincide con «${search}».`
                                : "Todavía no hay materiales registrados."}
                        </p>
                    ) : (
                        <div className="relative overflow-x-auto rounded-lg border border-line">
                            {/* Fixed shares of the width keep the columns still, whatever the rows show */}
                            <table className="w-full min-w-160 table-fixed text-sm whitespace-nowrap">
                                <thead>
                                    <tr className="bg-page text-left text-xs text-ink-soft">
                                        <SortableHeader
                                            column={columnOf(materialSortColumns, "codigo")}
                                            sort={sort}
                                            className="w-[24%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(materialSortColumns, "troquel")}
                                            sort={sort}
                                            className="w-[26%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(materialSortColumns, "descripcion")}
                                            sort={sort}
                                            className="border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(materialSortColumns, "rollos")}
                                            sort={sort}
                                            className="w-[13%] border-b border-line px-3 py-2.5 text-right"
                                            align="right"
                                        />
                                        <SortableHeader
                                            column={columnOf(materialSortColumns, "estado")}
                                            sort={sort}
                                            className="w-[14%] border-b border-line px-3 py-2.5"
                                        />
                                        {canEdit && (
                                            <th className="w-[9%] border-b border-line px-3 py-2.5">
                                                <span className="sr-only">Acciones</span>
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {materials.data.map((material) => (
                                        <tr
                                            key={material.id}
                                            className="border-b border-line last:border-b-0"
                                        >
                                            <td
                                                title={material.code}
                                                className={`truncate px-3 py-2.5 font-mono font-semibold ${
                                                    material.isActive ? "" : "text-ink-soft"
                                                }`}
                                            >
                                                {material.code}
                                            </td>
                                            {/* Only shown here: it is picked from the die */}
                                            {material.die ? (
                                                <td
                                                    title={material.die.name}
                                                    className="truncate px-3 py-2.5"
                                                >
                                                    <CatalogLink
                                                        to={`/catalogos/troqueles/${material.die.id}/editar`}
                                                        linkClassName="text-accent underline-offset-2 hover:underline"
                                                        className={`font-mono text-[13px] ${
                                                            material.die.isActive
                                                                ? ""
                                                                : "line-through"
                                                        }`}
                                                    >
                                                        {material.die.name}
                                                    </CatalogLink>
                                                </td>
                                            ) : (
                                                <td className="truncate px-3 py-2.5 text-[13px] text-warning-text">
                                                    Sin troquel
                                                </td>
                                            )}
                                            <td
                                                title={material.description ?? undefined}
                                                className="truncate px-3 py-2.5 text-ink-soft"
                                            >
                                                {material.description ?? "—"}
                                            </td>
                                            <td className="px-3 py-2.5 text-right tabular-nums">
                                                {material.coilCount > 0 ? (
                                                    <Link
                                                        to={`/aceros/rollos?material=${material.id}`}
                                                        aria-label={`Ver los rollos de ${material.code}`}
                                                        className="font-semibold text-accent underline-offset-2 hover:underline"
                                                    >
                                                        {material.coilCount}
                                                    </Link>
                                                ) : (
                                                    <span className="text-ink-soft">0</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <StatusBadge isActive={material.isActive} />
                                            </td>
                                            {canEdit && (
                                                <td className="px-3 py-1 text-right">
                                                    <Link
                                                        to={`/catalogos/materiales/${material.id}/editar`}
                                                        aria-label={`Editar ${material.code}`}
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

                    <Pagination meta={materials.meta} noun="materiales" />
                </div>
            </div>

            {canEdit && (
                <aside className="flex min-w-0 flex-[1_1_350px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <h2 className="text-lg font-bold">Nuevo material</h2>
                    {created && (
                        <p
                            role="status"
                            className="flex items-center gap-2 rounded-lg bg-success-bg px-3 py-2 text-sm text-success"
                        >
                            <CheckCircleIcon className="size-5 shrink-0" strokeWidth={2} />
                            Se guardó{" "}
                            <span className="font-mono font-semibold">{created.code}</span>
                        </p>
                    )}
                    <MaterialForm key={formKey} errors={errors} submitLabel="Guardar" />
                    <p className="rounded-lg bg-page px-3 py-2.5 text-xs text-ink-soft">
                        Las medidas no van aquí: el peso, el ancho, el espesor y el avance se
                        capturan en cada rollo.
                    </p>
                    <p className="rounded-lg bg-page px-3 py-2.5 text-xs text-ink-soft">
                        El troquel no se elige aquí: cada troquel elige su material en Troqueles.
                    </p>
                </aside>
            )}
        </div>
    )
}

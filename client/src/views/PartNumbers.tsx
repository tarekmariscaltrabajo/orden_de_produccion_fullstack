import { useState } from "react"
import {
    CheckCircleIcon,
    CubeIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon
} from "@heroicons/react/24/outline"
import { Form, Link, useActionData, useLoaderData } from "react-router"
import { useCan } from "../hooks/useCan"
import { useFilterForm } from "../hooks/useFilterForm"
import type { newPartNumberAction } from "../actions/partNumberActions"
import PartNumberForm from "../components/PartNumberForm"
import Pagination, { PageSizeInput } from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { partNumberSortColumns, columnOf } from "../utils/sort"
import StatusBadge from "../components/StatusBadge"
import type { partNumbersLoader } from "../loaders/partNumberLoaders"
import { positionLabels } from "../types/partNumber"
import { formatNumber } from "../utils/format"

export default function PartNumbers() {
    const { partNumbers, dies, includeInactive, search, sort } =
        useLoaderData<typeof partNumbersLoader>()
    const canEdit = useCan()("manage_catalogs")
    const actionData = useActionData<typeof newPartNumberAction>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(search)
    const created = actionData && "created" in actionData ? actionData.created : undefined
    const errors = actionData && "errors" in actionData ? actionData.errors : undefined

    // A new key empties the form, only after a part number is saved: an error keeps what was typed
    const [formKey, setFormKey] = useState(0)
    const [lastCreatedId, setLastCreatedId] = useState<number>()
    if (created && created.id !== lastCreatedId) {
        setLastCreatedId(created.id)
        setFormKey(formKey + 1)
    }

    const total = partNumbers.meta.total
    const countText = search
        ? total === 0
            ? "Ningún número de parte coincide"
            : `${total} ${total === 1 ? "coincide" : "coinciden"}`
        : `${total} ${total === 1 ? "número de parte" : "números de parte"}`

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
                    <PageSizeInput limit={partNumbers.meta.limit} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold">Números de parte</h2>
                            {sort ? (
                                <SortNote
                                    columns={partNumberSortColumns}
                                    sort={sort}
                                    noun="Ordenados"
                                />
                            ) : (
                                <p className="text-sm text-ink-soft">
                                    Las piezas terminadas: cada una sale de un solo troquel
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
                            Buscar número de parte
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
                                placeholder="Buscar por código, nombre o troquel"
                                autoComplete="off"
                                onChange={(event) => submitWhileTyping(event.currentTarget.form!)}
                                className="h-11 w-full rounded-lg border border-line-strong bg-white pr-3 pl-10 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                            />
                        </div>
                        {/* Always shown and at a fixed width, so the search box keeps its size */}
                        <p
                            role="status"
                            className="ml-auto w-56 shrink-0 text-right text-sm text-ink-soft"
                        >
                            {countText}
                        </p>
                    </div>
                </Form>

                <div
                    aria-busy={isReloadingList}
                    className={`flex flex-col gap-4 transition-opacity ${isReloadingList ? "opacity-50" : ""}`}
                >
                    {partNumbers.data.length === 0 ? (
                        <p className="rounded-lg border border-line bg-page p-5 text-sm text-ink-soft">
                            {search
                                ? `Ningún número de parte coincide con «${search}».`
                                : "Todavía no hay números de parte registrados."}
                        </p>
                    ) : (
                        <div className="relative overflow-x-auto rounded-lg border border-line">
                            {/* Fixed shares of the width keep the columns still, whatever the rows show */}
                            <table className="w-full min-w-150 table-fixed text-sm whitespace-nowrap">
                                <thead>
                                    <tr className="bg-page text-left text-xs text-ink-soft">
                                        <SortableHeader
                                            column={columnOf(partNumberSortColumns, "codigo")}
                                            sort={sort}
                                            className="w-[20%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(partNumberSortColumns, "nombre")}
                                            sort={sort}
                                            className="border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(partNumberSortColumns, "troquel")}
                                            sort={sort}
                                            className="w-[27%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(partNumberSortColumns, "existencia")}
                                            sort={sort}
                                            className="w-[11%] border-b border-line px-3 py-2.5 text-right"
                                            align="right"
                                        />
                                        <SortableHeader
                                            column={columnOf(partNumberSortColumns, "estado")}
                                            sort={sort}
                                            className="w-[12%] border-b border-line px-3 py-2.5"
                                        />
                                        {canEdit && (
                                            <th className="w-[8%] border-b border-line px-3 py-2.5">
                                                <span className="sr-only">Acciones</span>
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {partNumbers.data.map((partNumber) => (
                                        <tr
                                            key={partNumber.id}
                                            className="border-b border-line last:border-b-0"
                                        >
                                            <td
                                                title={partNumber.code}
                                                className={`truncate px-3 py-2.5 font-mono font-semibold ${
                                                    partNumber.isActive ? "" : "text-ink-soft"
                                                }`}
                                            >
                                                {partNumber.code}
                                            </td>
                                            <td
                                                title={partNumber.name}
                                                className={`truncate px-3 py-2.5 ${
                                                    partNumber.isActive ? "" : "text-ink-soft"
                                                }`}
                                            >
                                                {partNumber.name}
                                            </td>
                                            {/* The die, and below it where the piece comes out */}
                                            {partNumber.die && partNumber.position ? (
                                                <td
                                                    title={partNumber.die.name}
                                                    className="px-3 py-1.5"
                                                >
                                                    <span className="block truncate font-mono text-[13px]">
                                                        {partNumber.die.name}
                                                    </span>
                                                    <span className="block truncate text-xs text-ink-soft">
                                                        {positionLabels[partNumber.position]} ·{" "}
                                                        {partNumber.die.piecesPerStroke} por golpe
                                                    </span>
                                                </td>
                                            ) : (
                                                <td className="truncate px-3 py-2.5 text-[13px] text-ink-soft">
                                                    Sin troquel
                                                </td>
                                            )}
                                            <td className="px-3 py-2.5 text-right tabular-nums">
                                                <Link
                                                    to={`/producto-terminado/${partNumber.id}`}
                                                    title="Ver su producto terminado"
                                                    className={`font-semibold hover:underline ${partNumber.stockPieces === 0 ? "text-ink-soft" : "text-accent"}`}
                                                >
                                                    {formatNumber(partNumber.stockPieces)}
                                                </Link>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <StatusBadge isActive={partNumber.isActive} />
                                            </td>
                                            {canEdit && (
                                                <td className="px-3 py-1 text-right">
                                                    <Link
                                                        to={`/catalogos/numeros-de-parte/${partNumber.id}/editar`}
                                                        aria-label={`Editar ${partNumber.code}`}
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

                    <Pagination meta={partNumbers.meta} noun="números de parte" />
                </div>
            </div>

            {canEdit && (
                <aside className="flex min-w-0 flex-[1_1_350px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <h2 className="text-lg font-bold">Nuevo número de parte</h2>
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
                    <PartNumberForm
                        key={formKey}
                        dies={dies}
                        errors={errors}
                        submitLabel="Guardar"
                    />
                    <div className="flex gap-2.5 rounded-lg bg-page px-3 py-2.5 text-xs text-ink-soft">
                        <CubeIcon
                            className="size-4.5 shrink-0"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        <p>
                            <span className="font-semibold text-ink">
                                La existencia de PT no se captura aquí.
                            </span>{" "}
                            La calculará la app con las órdenes: inventario inicial + piezas buenas
                            de las órdenes cerradas − salidas.
                        </p>
                    </div>
                </aside>
            )}
        </div>
    )
}

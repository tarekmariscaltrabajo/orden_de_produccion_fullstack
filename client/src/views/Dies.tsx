import { useState } from "react"
import {
    CheckCircleIcon,
    InformationCircleIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon
} from "@heroicons/react/24/outline"
import { Form, Link, useActionData, useLoaderData } from "react-router"
import { useCan } from "../hooks/useCan"
import { useFilterForm } from "../hooks/useFilterForm"
import type { newDieAction } from "../actions/dieActions"
import DieForm from "../components/DieForm"
import Pagination, { PageSizeInput } from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { dieSortColumns, columnOf } from "../utils/sort"
import StatusBadge from "../components/StatusBadge"
import type { diesLoader } from "../loaders/dieLoaders"
import { dieType, dieTypeDescription } from "../types/die"

export default function Dies() {
    const { dies, presses, materials, includeInactive, search, sort } =
        useLoaderData<typeof diesLoader>()
    const canEdit = useCan()("manage_catalogs")
    const actionData = useActionData<typeof newDieAction>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(search)
    const created = actionData && "created" in actionData ? actionData.created : undefined
    const errors = actionData && "errors" in actionData ? actionData.errors : undefined

    // A new key empties the form, only after a die is saved: an error keeps what was typed
    const [formKey, setFormKey] = useState(0)
    const [lastCreatedId, setLastCreatedId] = useState<number>()
    if (created && created.id !== lastCreatedId) {
        setLastCreatedId(created.id)
        setFormKey(formKey + 1)
    }

    const total = dies.meta.total
    const countText = search
        ? total === 0
            ? "Ningún troquel coincide"
            : `${total} ${total === 1 ? "coincide" : "coinciden"}`
        : `${total} ${total === 1 ? "troquel" : "troqueles"}`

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
                    <PageSizeInput limit={dies.meta.limit} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold">Troqueles</h2>
                            {sort ? (
                                <SortNote columns={dieSortColumns} sort={sort} noun="Ordenados" />
                            ) : (
                                <p className="text-sm text-ink-soft">Qué piezas saca cada golpe</p>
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
                            Buscar troquel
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
                                maxLength={80}
                                placeholder="Buscar por nombre o número de parte"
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
                    {dies.data.length === 0 ? (
                        <p className="rounded-lg border border-line bg-page p-5 text-sm text-ink-soft">
                            {search
                                ? `Ningún troquel coincide con «${search}».`
                                : "Todavía no hay troqueles registrados."}
                        </p>
                    ) : (
                        <div className="relative overflow-x-auto rounded-lg border border-line">
                            {/* Fixed shares of the width keep the columns still, whatever the rows show */}
                            <table className="w-full min-w-180 table-fixed text-sm whitespace-nowrap">
                                <thead>
                                    <tr className="bg-page text-left text-xs text-ink-soft">
                                        <SortableHeader
                                            column={columnOf(dieSortColumns, "nombre")}
                                            sort={sort}
                                            className="w-[24%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(dieSortColumns, "tipo")}
                                            sort={sort}
                                            className="w-[10%] border-b border-line px-3 py-2.5"
                                        />
                                        <th className="border-b border-line px-3 py-2.5 font-semibold">
                                            Números de parte
                                        </th>
                                        <th className="w-[13%] border-b border-line px-3 py-2.5 font-semibold">
                                            Prensas
                                        </th>
                                        <SortableHeader
                                            column={columnOf(dieSortColumns, "material")}
                                            sort={sort}
                                            className="w-[17%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(dieSortColumns, "estado")}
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
                                    {dies.data.map((die) => {
                                        const codes = die.partNumbers
                                            .map((partNumber) => partNumber.code)
                                            .join(" · ")
                                        return (
                                            <tr
                                                key={die.id}
                                                className="border-b border-line last:border-b-0"
                                            >
                                                <td
                                                    title={die.name}
                                                    className={`truncate px-3 py-2.5 font-mono font-semibold ${
                                                        die.isActive ? "" : "text-ink-soft"
                                                    }`}
                                                >
                                                    {die.name}
                                                </td>
                                                {/* Only the type, as the plant writes it: what it means
                                                    shows on hover, to leave room for the presses */}
                                                <td
                                                    title={dieTypeDescription(
                                                        die.kind,
                                                        die.piecesPerStroke
                                                    )}
                                                    className="truncate px-3 py-2.5"
                                                >
                                                    <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
                                                        {dieType(die.kind, die.piecesPerStroke)}
                                                    </span>
                                                    <span className="sr-only">
                                                        {", "}
                                                        {dieTypeDescription(
                                                            die.kind,
                                                            die.piecesPerStroke
                                                        )}
                                                    </span>
                                                </td>
                                                {codes ? (
                                                    <td
                                                        title={codes}
                                                        className="truncate px-3 py-2.5 font-mono text-[13px]"
                                                    >
                                                        {die.partNumbers.map(
                                                            (partNumber, index) => (
                                                                <span key={partNumber.id}>
                                                                    {index > 0 && " · "}
                                                                    <span
                                                                        title={
                                                                            partNumber.isActive
                                                                                ? undefined
                                                                                : "Inactivo"
                                                                        }
                                                                        className={
                                                                            partNumber.isActive
                                                                                ? ""
                                                                                : "text-ink-soft line-through"
                                                                        }
                                                                    >
                                                                        {partNumber.code}
                                                                    </span>
                                                                </span>
                                                            )
                                                        )}
                                                    </td>
                                                ) : (
                                                    <td className="truncate px-3 py-2.5 text-[13px] text-warning-text">
                                                        Sin número de parte
                                                    </td>
                                                )}
                                                {die.presses.length > 0 ? (
                                                    <td
                                                        title={die.presses
                                                            .map((press) => press.number)
                                                            .join(", ")}
                                                        className="truncate px-3 py-2"
                                                    >
                                                        {die.presses.map((press) => (
                                                            <span
                                                                key={press.id}
                                                                title={
                                                                    press.isActive
                                                                        ? undefined
                                                                        : "Prensa inactiva"
                                                                }
                                                                className={`mr-1 inline-block min-w-6 rounded-md px-1.5 py-0.5 text-center text-xs font-semibold ${
                                                                    press.isActive
                                                                        ? "bg-accent-soft text-accent"
                                                                        : "bg-neutral-bg text-ink-soft line-through"
                                                                }`}
                                                            >
                                                                {press.number}
                                                            </span>
                                                        ))}
                                                    </td>
                                                ) : (
                                                    <td className="truncate px-3 py-2.5 text-[13px] text-warning-text">
                                                        Sin prensas
                                                    </td>
                                                )}
                                                {die.material ? (
                                                    <td
                                                        title={
                                                            die.material.isActive
                                                                ? die.material.code
                                                                : `${die.material.code}, inactivo`
                                                        }
                                                        className={`truncate px-3 py-2.5 font-mono text-[13px] ${
                                                            die.material.isActive
                                                                ? ""
                                                                : "text-ink-soft line-through"
                                                        }`}
                                                    >
                                                        {die.material.code}
                                                    </td>
                                                ) : (
                                                    <td className="truncate px-3 py-2.5 text-[13px] text-warning-text">
                                                        Sin material
                                                    </td>
                                                )}
                                                <td className="px-3 py-2.5">
                                                    <StatusBadge isActive={die.isActive} />
                                                </td>
                                                {canEdit && (
                                                    <td className="px-3 py-1 text-right">
                                                        <Link
                                                            to={`/catalogos/troqueles/${die.id}/editar`}
                                                            aria-label={`Editar ${die.name}`}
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
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <Pagination meta={dies.meta} noun="troqueles" />
                </div>

                <p className="rounded-lg bg-page px-3 py-2.5 text-xs text-ink-soft">
                    Un troquel sin número de parte o sin prensas no se podrá elegir al crear una
                    orden. Uno sin material no pide autorización con un rollo de otro material.
                </p>
            </div>

            {canEdit && (
                <aside className="flex min-w-0 flex-[1_1_350px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <h2 className="text-lg font-bold">Nuevo troquel</h2>
                    {created && (
                        <p
                            role="status"
                            className="flex items-center gap-2 rounded-lg bg-success-bg px-3 py-2 text-sm text-success"
                        >
                            <CheckCircleIcon className="size-5 shrink-0" strokeWidth={2} />
                            Se guardó{" "}
                            <span className="truncate font-mono font-semibold">{created.name}</span>
                        </p>
                    )}
                    <DieForm
                        key={formKey}
                        presses={presses}
                        materials={materials}
                        errors={errors}
                        submitLabel="Guardar"
                    />
                    <div className="flex gap-2.5 rounded-lg bg-page px-3 py-2.5 text-xs text-ink-soft">
                        <InformationCircleIcon
                            className="size-4.5 shrink-0"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        <p>
                            Los números de parte se le asignan desde su propio catálogo, al dar de
                            alta cada pieza.
                        </p>
                    </div>
                </aside>
            )}
        </div>
    )
}

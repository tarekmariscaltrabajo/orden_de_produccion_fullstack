import { useState } from "react"
import { CheckCircleIcon, MagnifyingGlassIcon, PencilSquareIcon } from "@heroicons/react/24/outline"
import { Form, Link, useActionData, useLoaderData } from "react-router"
import { useFilterForm } from "../hooks/useFilterForm"
import type { newMaterialAction } from "../actions/materialActions"
import CatalogTabs from "../components/CatalogTabs"
import MaterialForm from "../components/MaterialForm"
import Pagination from "../components/Pagination"
import StatusBadge from "../components/StatusBadge"
import type { materialsLoader } from "../loaders/materialLoaders"

export default function Materials() {
    const { materials, includeInactive, search } = useLoaderData<typeof materialsLoader>()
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

    function pageUrl(page: number) {
        const params = new URLSearchParams()
        if (includeInactive) {
            params.set("inactivos", "1")
        }
        if (search) {
            params.set("buscar", search)
        }
        params.set("pagina", String(page))
        return `?${params}`
    }

    const total = materials.meta.total
    const countText = search
        ? total === 0
            ? "Ningún material coincide"
            : `${total} ${total === 1 ? "material coincide" : "materiales coinciden"}`
        : `${total} ${total === 1 ? "material" : "materiales"}`

    return (
        <section className="flex flex-col gap-5">
            <h1 className="text-3xl font-bold">Catálogos</h1>
            <CatalogTabs />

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
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-bold">Materiales</h2>
                                <p className="text-sm text-ink-soft">
                                    Los tipos de acero que se eligen al registrar un rollo
                                </p>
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
                                    onChange={(event) =>
                                        submitWhileTyping(event.currentTarget.form!)
                                    }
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
                                <table className="w-full min-w-120 table-fixed text-sm whitespace-nowrap">
                                    <thead>
                                        <tr className="bg-page text-left text-xs text-ink-soft">
                                            <th className="w-[34%] border-b border-line px-3 py-2.5 font-semibold">
                                                Código
                                            </th>
                                            <th className="border-b border-line px-3 py-2.5 font-semibold">
                                                Descripción
                                            </th>
                                            <th
                                                title="Rollos en uso: todos menos los dados de baja"
                                                className="w-[13%] border-b border-line px-3 py-2.5 text-right font-semibold"
                                            >
                                                Rollos
                                            </th>
                                            <th className="w-[20%] border-b border-line px-3 py-2.5 font-semibold">
                                                Estado
                                            </th>
                                            <th className="w-[12%] border-b border-line px-3 py-2.5">
                                                <span className="sr-only">Acciones</span>
                                            </th>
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
                                                <td className="px-3 py-1 text-right">
                                                    <Link
                                                        to={`/catalogos/materiales/${material.id}/editar`}
                                                        aria-label={`Editar ${material.code}`}
                                                        title="Editar"
                                                        className="inline-flex size-9 items-center justify-center rounded-lg text-accent hover:bg-accent-soft"
                                                    >
                                                        <PencilSquareIcon
                                                            className="size-5"
                                                            strokeWidth={2}
                                                            aria-hidden="true"
                                                        />
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <Pagination
                            page={materials.meta.page}
                            totalPages={materials.meta.totalPages}
                            pageUrl={pageUrl}
                        />
                    </div>
                </div>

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
                </aside>
            </div>
        </section>
    )
}

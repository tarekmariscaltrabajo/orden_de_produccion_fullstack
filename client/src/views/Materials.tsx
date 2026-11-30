import { useState } from "react"
import { CheckCircleIcon, PencilSquareIcon } from "@heroicons/react/24/outline"
import { Form, Link, useActionData, useLoaderData, useSubmit } from "react-router"
import type { newMaterialAction } from "../actions/materialActions"
import CatalogTabs from "../components/CatalogTabs"
import MaterialForm from "../components/MaterialForm"
import Pagination from "../components/Pagination"
import StatusBadge from "../components/StatusBadge"
import type { materialsLoader } from "../loaders/materialLoaders"

export default function Materials() {
    const { materials, includeInactive } = useLoaderData<typeof materialsLoader>()
    const actionData = useActionData<typeof newMaterialAction>()
    const submit = useSubmit()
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
        params.set("pagina", String(page))
        return `?${params}`
    }

    return (
        <section className="flex flex-col gap-5">
            <h1 className="text-3xl font-bold">Catálogos</h1>
            <CatalogTabs />

            <div className="flex flex-wrap items-start gap-5">
                <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold">Materiales</h2>
                            <p className="text-sm text-ink-soft">
                                Los tipos de acero que se eligen al registrar un rollo
                            </p>
                        </div>
                        <Form method="get">
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    name="inactivos"
                                    value="1"
                                    defaultChecked={includeInactive}
                                    onChange={(event) => submit(event.currentTarget.form)}
                                    className="size-4.5 accent-accent"
                                />
                                Mostrar inactivos
                            </label>
                        </Form>
                    </div>

                    {materials.data.length === 0 ? (
                        <p className="rounded-lg border border-line bg-page p-5 text-sm text-ink-soft">
                            Todavía no hay materiales registrados.
                        </p>
                    ) : (
                        <div className="relative overflow-x-auto rounded-lg border border-line">
                            {/* Fixed shares of the width keep the columns still, whatever the rows show */}
                            <table className="w-full min-w-120 table-fixed text-sm whitespace-nowrap">
                                <thead>
                                    <tr className="bg-page text-left text-xs text-ink-soft">
                                        <th className="w-[36%] border-b border-line px-3 py-2.5 font-semibold">
                                            Código
                                        </th>
                                        <th className="border-b border-line px-3 py-2.5 font-semibold">
                                            Descripción
                                        </th>
                                        <th className="w-[22%] border-b border-line px-3 py-2.5 font-semibold">
                                            Estado
                                        </th>
                                        <th className="w-[17%] border-b border-line px-3 py-2.5">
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

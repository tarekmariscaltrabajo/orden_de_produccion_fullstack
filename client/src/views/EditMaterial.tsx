import { Link, useActionData, useLoaderData } from "react-router"
import type { editMaterialAction } from "../actions/materialActions"
import MaterialForm from "../components/MaterialForm"
import type { editMaterialLoader } from "../loaders/materialLoaders"

export default function EditMaterial() {
    const material = useLoaderData<typeof editMaterialLoader>()
    const actionData = useActionData<typeof editMaterialAction>()

    return (
        <section className="flex max-w-xl flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/catalogos/materiales" className="underline">
                        Catálogos
                    </Link>{" "}
                    › Editar material
                </p>
                <h1 title={material.code} className="truncate font-mono text-3xl font-bold">
                    {material.code}
                </h1>
            </div>

            <div className="rounded-xl border border-line bg-white p-5">
                <MaterialForm
                    material={material}
                    errors={actionData?.errors}
                    submitLabel="Guardar cambios"
                    cancelTo="/catalogos/materiales"
                />
            </div>

            <p className="text-sm text-ink-soft">
                Un material no se borra. Si ya no se usa, quita la marca de Activo: deja de aparecer
                al registrar rollos, pero sigue en el historial.
            </p>
        </section>
    )
}

import { Link, useActionData, useLoaderData } from "react-router"
import type { editCoilAction } from "../actions/coilActions"
import CoilForm from "../components/CoilForm"
import type { editCoilLoader } from "../loaders/coilLoaders"

export default function EditCoil() {
    const { coil, materials } = useLoaderData<typeof editCoilLoader>()
    const actionData = useActionData<typeof editCoilAction>()
    const detailUrl = `/aceros/rollos/${coil.id}`

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/aceros/rollos" className="underline">
                        Aceros
                    </Link>{" "}
                    ›{" "}
                    <Link to={detailUrl} className="underline">
                        Rollo {coil.folio}
                    </Link>{" "}
                    › Editar
                </p>
                <h1 className="text-3xl font-bold">Editar rollo {coil.folio}</h1>
                <p className="text-sm text-ink-soft">
                    Para corregir los datos de la etiqueta. El estado no cambia aquí.
                </p>
            </div>
            <CoilForm
                coil={coil}
                materials={materials}
                errors={actionData?.errors}
                submitLabel="Guardar cambios"
                cancelTo={detailUrl}
            />
        </section>
    )
}

import { Link, useActionData, useLoaderData } from "react-router"
import type { editCoilAction } from "../actions/coilActions"
import CoilForm from "../components/CoilForm"
import type { editCoilLoader } from "../loaders/coilLoaders"

export default function EditCoil() {
    const { coil, materials, suppliers } = useLoaderData<typeof editCoilLoader>()
    const actionData = useActionData<typeof editCoilAction>()
    const detailUrl = `/aceros/rollos/${coil.id}`
    // A deactivated order used no steel: only open and closed ones lock the coil
    const usedBy = coil.consumptions.filter((consumption) => consumption.status !== "inactive")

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
                    {usedBy.length > 0
                        ? "Corrige los datos de la etiqueta que no mueven ningún cálculo."
                        : "Para corregir los datos de la etiqueta. El estado no cambia aquí."}
                </p>
            </div>
            <CoilForm
                coil={coil}
                usedBy={usedBy}
                materials={materials}
                suppliers={suppliers}
                errors={actionData?.errors}
                submitLabel="Guardar cambios"
                cancelTo={detailUrl}
            />
        </section>
    )
}

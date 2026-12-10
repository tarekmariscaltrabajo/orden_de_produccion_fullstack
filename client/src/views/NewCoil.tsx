import { Link, useActionData, useLoaderData } from "react-router"
import type { newCoilAction } from "../actions/coilActions"
import CoilForm from "../components/CoilForm"
import type { newCoilLoader } from "../loaders/coilLoaders"

export default function NewCoil() {
    const { materials, suppliers } = useLoaderData<typeof newCoilLoader>()
    const actionData = useActionData<typeof newCoilAction>()

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/aceros/rollos" className="underline">
                        Aceros
                    </Link>{" "}
                    › Registrar rollo
                </p>
                <h1 className="text-3xl font-bold">Registrar rollo de acero</h1>
                <p className="text-sm text-ink-soft">
                    Los mismos datos de la etiqueta del rollo. El folio se captura aquí, junto con
                    todo lo demás.
                </p>
            </div>
            <CoilForm
                materials={materials}
                suppliers={suppliers}
                errors={actionData?.errors}
                submitLabel="Guardar rollo"
                cancelTo="/aceros/rollos"
            />
        </section>
    )
}

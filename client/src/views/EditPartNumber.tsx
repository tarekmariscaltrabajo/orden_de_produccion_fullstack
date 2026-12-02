import { Link, useActionData, useLoaderData } from "react-router"
import type { editPartNumberAction } from "../actions/partNumberActions"
import PartNumberForm from "../components/PartNumberForm"
import type { editPartNumberLoader } from "../loaders/partNumberLoaders"

export default function EditPartNumber() {
    const { partNumber, dies } = useLoaderData<typeof editPartNumberLoader>()
    const actionData = useActionData<typeof editPartNumberAction>()

    return (
        <section className="flex max-w-xl flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/catalogos/numeros-de-parte" className="underline">
                        Catálogos
                    </Link>{" "}
                    › Editar número de parte
                </p>
                <h1 title={partNumber.code} className="truncate font-mono text-3xl font-bold">
                    {partNumber.code}
                </h1>
            </div>

            <div className="rounded-xl border border-line bg-white p-5">
                <PartNumberForm
                    partNumber={partNumber}
                    dies={dies}
                    errors={actionData?.errors}
                    submitLabel="Guardar cambios"
                    cancelTo="/catalogos/numeros-de-parte"
                />
            </div>

            <p className="text-sm text-ink-soft">
                Un número de parte no se borra. Si ya no se fabrica, quita la marca de Activo: deja
                de aparecer en las listas, pero sigue en el historial.
            </p>
        </section>
    )
}

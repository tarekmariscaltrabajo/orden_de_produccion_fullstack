import { XMarkIcon } from "@heroicons/react/24/outline"
import { Link, useActionData, useLoaderData, useOutletContext } from "react-router"
import type { editPressAction } from "../actions/pressActions"
import PressForm from "../components/PressForm"
import type { editPressLoader } from "../loaders/pressLoaders"
import type { PressPanelContext } from "./Presses"

export default function EditPressPanel() {
    const press = useLoaderData<typeof editPressLoader>()
    const actionData = useActionData<typeof editPressAction>()
    const { backTo } = useOutletContext<PressPanelContext>()

    return (
        <>
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Prensa {press.number}</h2>
                <Link
                    to={backTo}
                    aria-label="Cerrar"
                    title="Cerrar"
                    className="-my-2 -mr-2 inline-flex size-11 items-center justify-center rounded-lg text-ink-soft hover:bg-page"
                >
                    <XMarkIcon className="size-5" strokeWidth={2} aria-hidden="true" />
                </Link>
            </div>
            {/* A new key for each press, so the form shows the one just opened */}
            <PressForm
                key={press.id}
                press={press}
                errors={actionData?.errors}
                submitLabel="Guardar cambios"
                cancelTo={backTo}
            />
            <p className="text-xs text-ink-soft">
                Una prensa no se borra. Si ya no se usa, quita la marca de Activa: deja de aparecer
                en las listas, pero sigue en el historial.
            </p>
        </>
    )
}

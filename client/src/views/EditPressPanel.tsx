import { XMarkIcon } from "@heroicons/react/24/outline"
import { Link, useActionData, useLoaderData, useOutletContext } from "react-router"
import type { editPressAction } from "../actions/pressActions"
import PressForm from "../components/PressForm"
import type { editPressLoader } from "../loaders/pressLoaders"
import { dieType } from "../types/die"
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
            <div className="flex flex-col gap-2 border-t border-line pt-4">
                <h3 className="text-sm font-semibold">Troqueles que corren aquí</h3>
                {press.dies.length === 0 ? (
                    <p className="text-sm text-warning-text">Ningún troquel corre aquí todavía.</p>
                ) : (
                    <ul className="flex flex-col gap-1.5">
                        {press.dies.map((die) => (
                            <li
                                key={die.id}
                                className="flex min-h-10 items-center justify-between gap-2.5 rounded-lg bg-page px-3"
                            >
                                <Link
                                    to={`/catalogos/troqueles/${die.id}/editar`}
                                    title={die.name}
                                    className={`truncate font-mono text-[13px] font-semibold ${
                                        die.isActive ? "text-accent" : "text-ink-soft line-through"
                                    }`}
                                >
                                    {die.name}
                                </Link>
                                <span className="flex shrink-0 items-center gap-2">
                                    {!die.isActive && (
                                        <span className="text-xs text-ink-soft">Inactivo</span>
                                    )}
                                    <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
                                        {dieType(die.kind, die.piecesPerStroke)}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
                <p className="text-xs text-ink-soft">
                    Para cambiarlos, edita el troquel: ahí se eligen sus prensas.
                </p>
            </div>
            <p className="text-xs text-ink-soft">
                Una prensa no se borra. Si ya no se usa, quita la marca de Activa: deja de aparecer
                en las listas, pero sigue en el historial.
            </p>
        </>
    )
}

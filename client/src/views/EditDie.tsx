import { Link, useActionData, useLoaderData } from "react-router"
import type { editDieAction } from "../actions/dieActions"
import DieForm from "../components/DieForm"
import type { editDieLoader } from "../loaders/dieLoaders"

const positionLabels = { left: "IZQ", right: "DER", center: "Central" } as const

export default function EditDie() {
    const { die, presses, materials } = useLoaderData<typeof editDieLoader>()
    const actionData = useActionData<typeof editDieAction>()

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/catalogos/troqueles" className="underline">
                        Catálogos
                    </Link>{" "}
                    › Editar troquel
                </p>
                <h1 title={die.name} className="truncate font-mono text-3xl font-bold">
                    {die.name}
                </h1>
            </div>

            {/* The part numbers go beside the form, seen as the page opens; on a narrow
                screen they go first, above it */}
            <div className="flex flex-wrap items-start gap-5">
                <div className="min-w-0 flex-[999_1_28rem] rounded-xl border border-line bg-white p-5 lg:max-w-xl">
                    <DieForm
                        die={die}
                        presses={presses}
                        materials={materials}
                        errors={actionData?.errors}
                        submitLabel="Guardar cambios"
                        cancelTo="/catalogos/troqueles"
                    />
                </div>

                <aside className="order-first flex min-w-0 flex-[1_1_18rem] flex-col gap-4 sm:order-none lg:max-w-sm">
                    <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
                        <div>
                            <h2 className="text-base font-bold">Números de parte</h2>
                            <p className="text-sm text-ink-soft">Lo que saca este troquel</p>
                        </div>
                        {die.partNumbers.length === 0 ? (
                            <p className="text-sm text-warning-text">
                                Sin número de parte todavía. Se le asigna desde el catálogo de
                                números de parte.
                            </p>
                        ) : (
                            <ul className="flex flex-col divide-y divide-line text-sm">
                                {die.partNumbers.map((partNumber) => (
                                    <li
                                        key={partNumber.id}
                                        className="flex min-w-0 items-start gap-2.5 py-2 first:pt-0 last:pb-0"
                                    >
                                        <span className="mt-0.5 w-14 shrink-0 text-xs font-semibold text-ink-soft">
                                            {positionLabels[partNumber.position]}
                                        </span>
                                        <span className="flex min-w-0 flex-col">
                                            <Link
                                                to={`/catalogos/numeros-de-parte/${partNumber.id}/editar`}
                                                className={`truncate font-mono font-semibold text-accent hover:underline ${
                                                    partNumber.isActive ? "" : "line-through"
                                                }`}
                                            >
                                                {partNumber.code}
                                            </Link>
                                            <span className="truncate text-xs text-ink-soft">
                                                {partNumber.name}
                                                {partNumber.isActive ? "" : " · inactivo"}
                                            </span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <p className="text-sm text-ink-soft">
                        Un troquel no se borra. Si ya no se usa, quita la marca de Activo: deja de
                        aparecer en las listas, pero sigue en el historial.
                    </p>
                </aside>
            </div>
        </section>
    )
}

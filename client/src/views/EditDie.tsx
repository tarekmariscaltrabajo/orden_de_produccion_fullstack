import { Link, useActionData, useLoaderData } from "react-router"
import type { editDieAction } from "../actions/dieActions"
import DieForm from "../components/DieForm"
import type { editDieLoader } from "../loaders/dieLoaders"

const positionLabels = { left: "IZQ", right: "DER", center: "Central" } as const

export default function EditDie() {
    const { die, presses } = useLoaderData<typeof editDieLoader>()
    const actionData = useActionData<typeof editDieAction>()

    return (
        <section className="flex max-w-xl flex-col gap-5">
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

            <div className="rounded-xl border border-line bg-white p-5">
                <DieForm
                    die={die}
                    presses={presses}
                    errors={actionData?.errors}
                    submitLabel="Guardar cambios"
                    cancelTo="/catalogos/troqueles"
                />
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-5">
                <h2 className="text-sm font-semibold">Números de parte de este troquel</h2>
                {die.partNumbers.length === 0 ? (
                    <p className="text-sm text-warning-text">Sin número de parte todavía.</p>
                ) : (
                    <ul className="flex flex-col gap-1.5 text-sm">
                        {die.partNumbers.map((partNumber) => (
                            <li key={partNumber.id} className="flex min-w-0 items-center gap-2.5">
                                <span className="w-14 shrink-0 text-xs font-semibold text-ink-soft">
                                    {positionLabels[partNumber.position]}
                                </span>
                                <span
                                    className={`truncate font-mono font-semibold ${
                                        partNumber.isActive ? "" : "text-ink-soft line-through"
                                    }`}
                                >
                                    {partNumber.code}
                                </span>
                                <span className="truncate text-ink-soft">{partNumber.name}</span>
                                {!partNumber.isActive && (
                                    <span className="shrink-0 text-xs text-ink-soft">Inactivo</span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <p className="text-sm text-ink-soft">
                Un troquel no se borra. Si ya no se usa, quita la marca de Activo: deja de aparecer
                en las listas, pero sigue en el historial.
            </p>
        </section>
    )
}

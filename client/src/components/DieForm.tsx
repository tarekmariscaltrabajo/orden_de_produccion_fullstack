import { useState } from "react"
import { LockClosedIcon } from "@heroicons/react/24/outline"
import { Form, Link, useNavigation } from "react-router"
import { useFieldErrors } from "../hooks/useFieldErrors"
import {
    DIE_KINDS,
    DieFieldsSchema,
    dieType,
    isValidPieces,
    typeFromName,
    type Die,
    type DieKind,
    type DiePress
} from "../types/die"
import type { Material } from "../types"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"
import { CODE_HELP } from "../types/code"

export type DieFormErrors = {
    name?: string[]
    kind?: string[]
    piecesPerStroke?: string[]
    speedGpm?: string[]
    notes?: string[]
    pressIds?: string[]
    materialId?: string[]
}

type DieFormProps = {
    die?: Die
    // The active presses to choose from
    presses: DiePress[]
    // The active materials to choose from, each with the die it is for
    materials: Material[]
    errors?: DieFormErrors
    submitLabel: string
    cancelTo?: string
}

const fieldClass = `rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

const kindLabels: Record<DieKind, string> = {
    LR: "LR · izquierda y derecha",
    C: "C · central"
}

// Says a field can no longer change, next to its label
function Locked() {
    return <LockClosedIcon className="size-3.5 text-ink-soft" strokeWidth={2} aria-label="fijo" />
}

// What one stroke makes, in words. Undefined while the pieces per stroke are not 1, 2 or 4
function strokeText(kind: DieKind, pieces: number) {
    if (kind === "LR") {
        return "Cada golpe saca 1 IZQ y 1 DER: dos números de parte."
    }
    if (!isValidPieces(pieces)) {
        return undefined
    }
    return pieces === 1
        ? "Cada golpe saca 1 pieza: un solo número de parte."
        : `Cada golpe saca ${pieces} piezas iguales: un solo número de parte.`
}

// The presses the form offers: the active ones, plus any the die already runs on that was
// deactivated since, so it shows and can stay or go
function pressOptions(presses: DiePress[], die?: Die) {
    const options = [...presses]
    for (const press of die?.presses ?? []) {
        if (!options.some((option) => option.id === press.id)) {
            options.push(press)
        }
    }
    return options.sort((a, b) => a.number - b.number)
}

// The materials the form offers: the active ones, plus the die's own if it was deactivated
// since, so it can stay. One that is another die's shows, but cannot be picked
function materialOptions(materials: Material[], die?: Die) {
    const options = materials.map((material) => ({
        id: material.id,
        code: material.code,
        otherDie: material.die && material.die.id !== die?.id ? material.die.name : null
    }))
    if (die?.material && !options.some((option) => option.id === die.material!.id)) {
        options.push({ id: die.material.id, code: die.material.code, otherDie: null })
    }
    // The free ones first, then those of another die; each group by code
    return options.sort(
        (a, b) =>
            Number(Boolean(a.otherDie)) - Number(Boolean(b.otherDie)) ||
            a.code.localeCompare(b.code)
    )
}

export default function DieForm({
    die,
    presses,
    materials,
    errors: actionErrors,
    submitLabel,
    cancelTo
}: DieFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const { errors, onChange, onBlur, clearError } = useFieldErrors(
        DieFieldsSchema.entries,
        actionErrors
    )

    // With part numbers the type stays as it is, kind and pieces per stroke together: their
    // positions depend on the kind, and a C2 stays a C2
    const kindLocked = (die?.partNumbers.length ?? 0) > 0

    const [kind, setKind] = useState<DieKind | "">(die?.kind ?? "")
    // An LR always makes 1 of each side
    const piecesLocked = kindLocked || kind === "LR"
    const [pieces, setPieces] = useState(die ? String(die.piecesPerStroke) : "")
    // A new die takes its type from the end of the name, until the user picks one by hand.
    // An existing die keeps its own
    const [typeChosen, setTypeChosen] = useState(Boolean(die))

    function followName(name: string) {
        if (typeChosen) {
            return
        }
        const fromName = typeFromName(name)
        if (fromName) {
            setKind(fromName.kind)
            setPieces(String(fromName.piecesPerStroke))
            clearError("kind")
            clearError("piecesPerStroke")
        }
    }

    const stroke = kind ? strokeText(kind, kind === "LR" ? 1 : Number(pieces)) : undefined
    const options = pressOptions(presses, die)
    const runsOn = new Set(die?.presses.map((press) => press.id))
    const materialChoices = materialOptions(materials, die)

    return (
        <Form
            method="post"
            noValidate
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <div className="flex flex-col gap-1.5">
                <label htmlFor="name" className="text-sm font-semibold">
                    Nombre{" "}
                    <span aria-hidden="true" className="text-required">
                        *
                    </span>
                </label>
                <input
                    id="name"
                    name="name"
                    defaultValue={die?.name}
                    placeholder="Ej. TRP-TI-P42-104-C2"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.name)}
                    aria-describedby="name-help name-error"
                    onChange={(event) => followName(event.currentTarget.value)}
                    className={`h-11 font-mono ${fieldClass}`}
                />
                <FieldError
                    id="name-error"
                    messages={errors?.name}
                    help={`El que ya usa la planta. Único, en mayúsculas. ${CODE_HELP}.`}
                    helpId="name-help"
                />
            </div>

            <fieldset className="flex flex-col gap-3" aria-describedby="kind-help kind-error">
                <legend className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                    Tipo
                    {kindLocked ? (
                        <Locked />
                    ) : (
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    )}
                </legend>
                {/* The two options share one line; a narrow form wraps the text, not the options */}
                <div className="flex flex-col gap-1.5">
                    <div className="grid grid-cols-2 gap-2">
                        {DIE_KINDS.map((option) => (
                            <label
                                key={option}
                                className={`btn-option flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-center text-sm leading-tight font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-checked:ring-1 has-checked:ring-accent ${
                                    errors?.kind ? "border-error" : "border-line-strong"
                                } ${kindLocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                            >
                                <input
                                    type="radio"
                                    name="kind"
                                    value={option}
                                    checked={kind === option}
                                    disabled={kindLocked}
                                    onChange={() => {
                                        setKind(option)
                                        setTypeChosen(true)
                                    }}
                                    className="size-4 shrink-0 accent-accent"
                                />
                                {kindLabels[option]}
                            </label>
                        ))}
                    </div>
                    {/* A disabled radio is not sent: the locked kind goes in a hidden field */}
                    {kindLocked && <input type="hidden" name="kind" value={kind} />}
                    <FieldError
                        id="kind-error"
                        messages={errors?.kind}
                        help={
                            kindLocked
                                ? "El tipo ya no se puede cambiar: el troquel tiene números de parte."
                                : "Se elige solo con el final del nombre (LR, C1, C2 o C4); se puede corregir."
                        }
                        helpId="kind-help"
                    />
                </div>

                <div className="flex flex-col gap-1.5">
                    <label
                        htmlFor="piecesPerStroke"
                        className="flex items-center gap-1.5 text-sm font-semibold"
                    >
                        Piezas por golpe
                        {piecesLocked ? (
                            <Locked />
                        ) : (
                            <span aria-hidden="true" className="text-required">
                                *
                            </span>
                        )}
                    </label>
                    {piecesLocked ? (
                        <>
                            {/* Read-only, not disabled: it still goes with the form */}
                            <input
                                id="piecesPerStroke"
                                name="piecesPerStroke"
                                value={kind === "LR" ? "1" : pieces}
                                readOnly
                                aria-describedby="pieces-help pieces-error"
                                className={`h-11 read-only:cursor-not-allowed read-only:border-line read-only:bg-page read-only:text-ink-soft read-only:focus:ring-0 ${fieldClass}`}
                            />
                            <FieldError
                                id="pieces-error"
                                messages={errors?.piecesPerStroke}
                                helpId="pieces-help"
                                help={
                                    kindLocked
                                        ? "Ya no se pueden cambiar: el troquel tiene números de parte."
                                        : "Un LR siempre saca 1 de cada lado."
                                }
                            />
                        </>
                    ) : (
                        <>
                            <input
                                id="piecesPerStroke"
                                name="piecesPerStroke"
                                inputMode="numeric"
                                autoComplete="off"
                                value={pieces}
                                onChange={(event) => {
                                    setPieces(event.currentTarget.value)
                                    setTypeChosen(true)
                                }}
                                aria-required="true"
                                aria-invalid={Boolean(errors?.piecesPerStroke)}
                                aria-describedby="pieces-error"
                                className={`h-11 ${fieldClass}`}
                            />
                            <FieldError id="pieces-error" messages={errors?.piecesPerStroke} />
                        </>
                    )}
                </div>

                {/* Shown as soon as there is a type. A C die without a valid number of pieces
                    yet says what is missing, and fills in as the number is typed */}
                {kind && (
                    <div className="flex items-center gap-2.5 rounded-lg border border-line bg-page px-3 py-2.5">
                        <span className="rounded border border-stock-line bg-white px-1.5 py-1 text-[11px] font-bold text-accent">
                            {stroke ? dieType(kind, kind === "LR" ? 1 : Number(pieces)) : "C"}
                        </span>
                        <span className={`text-sm ${stroke ? "" : "text-ink-soft"}`}>
                            {stroke ??
                                "Escribe las piezas por golpe (1, 2 o 4): todas iguales, un solo número de parte."}
                        </span>
                    </div>
                )}
            </fieldset>

            <fieldset
                className="flex flex-col gap-1.5"
                aria-describedby="presses-help presses-error"
            >
                <legend className="mb-1.5 text-sm font-semibold">Prensas donde puede correr</legend>
                {options.length === 0 ? (
                    <p className="rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink-soft">
                        Todavía no hay prensas activas. Se dan de alta en Catálogos › Prensas.
                    </p>
                ) : (
                    // Only the number, in squares 8 a row, up to 26rem wide so a wide form
                    // does not blow them up. The box itself is hidden and the whole button
                    // turns blue when checked, like the type options
                    <div className="grid max-w-104 grid-cols-8 gap-1.5">
                        {options.map((press) => (
                            <label
                                key={press.id}
                                title={press.isActive ? undefined : "Prensa inactiva"}
                                className={`btn-option flex aspect-square min-w-0 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                                    errors?.pressIds ? "border-error" : "border-line-strong"
                                } ${press.isActive ? "" : "text-ink-soft line-through"}`}
                            >
                                <input
                                    type="checkbox"
                                    name="pressIds"
                                    value={press.id}
                                    defaultChecked={runsOn.has(press.id)}
                                    aria-label={`Prensa ${press.number}${press.isActive ? "" : ", inactiva"}`}
                                    onChange={() => clearError("pressIds")}
                                    className="sr-only"
                                />
                                {press.number}
                            </label>
                        ))}
                    </div>
                )}
                <FieldError
                    id="presses-error"
                    messages={errors?.pressIds}
                    help="Opcional. Toca un número para elegirlo o quitarlo; solo aparecen las prensas activas."
                    helpId="presses-help"
                />
            </fieldset>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="materialId" className="text-sm font-semibold">
                    Material
                </label>
                <select
                    id="materialId"
                    name="materialId"
                    defaultValue={die?.materialId ?? ""}
                    aria-invalid={Boolean(errors?.materialId)}
                    aria-describedby="material-help material-error"
                    onChange={() => clearError("materialId")}
                    className={`h-11 font-mono ${fieldClass}`}
                >
                    <option value="" className="font-sans">
                        Sin material
                    </option>
                    {materialChoices.map((material) => (
                        <option
                            key={material.id}
                            value={material.id}
                            disabled={Boolean(material.otherDie)}
                        >
                            {material.otherDie
                                ? `${material.code} · es de ${material.otherDie}`
                                : material.code}
                        </option>
                    ))}
                </select>
                <FieldError
                    id="material-error"
                    messages={errors?.materialId}
                    help="Opcional por ahora. El de los rollos que corren en este troquel; los que ya son de otro troquel no se pueden elegir."
                    helpId="material-help"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="speedGpm" className="text-sm font-semibold">
                    Velocidad (golpes por minuto)
                </label>
                <input
                    id="speedGpm"
                    name="speedGpm"
                    inputMode="numeric"
                    autoComplete="off"
                    defaultValue={die?.speedGpm ?? ""}
                    aria-invalid={Boolean(errors?.speedGpm)}
                    aria-describedby="speed-help speed-error"
                    className={`h-11 ${fieldClass}`}
                />
                <FieldError
                    id="speed-error"
                    messages={errors?.speedGpm}
                    help="Opcional. Hoy casi no se registra en la orden."
                    helpId="speed-help"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="notes" className="text-sm font-semibold">
                    Notas
                </label>
                <textarea
                    id="notes"
                    name="notes"
                    rows={2}
                    defaultValue={die?.notes ?? ""}
                    aria-invalid={Boolean(errors?.notes)}
                    aria-describedby="notes-help notes-error"
                    className={`resize-y py-2.5 ${fieldClass}`}
                />
                <FieldError
                    id="notes-error"
                    messages={errors?.notes}
                    help="Opcional"
                    helpId="notes-help"
                />
            </div>

            <label className="flex items-center gap-2.5 text-sm">
                <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked={die?.isActive ?? true}
                    className="size-4.5 accent-accent"
                />
                Activo
            </label>

            <div className="flex justify-end gap-2.5">
                {cancelTo && (
                    <Link
                        to={cancelTo}
                        className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        Cancelar
                    </Link>
                )}
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                    {isSubmitting ? "Guardando..." : submitLabel}
                </button>
            </div>
        </Form>
    )
}

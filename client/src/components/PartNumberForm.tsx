import { useState } from "react"
import { Form, Link, useNavigation } from "react-router"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { dieType, type Die } from "../types/die"
import {
    PartNumberFieldsSchema,
    positionLabels,
    type PartNumber,
    type PartPosition
} from "../types/partNumber"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"
import { CODE_HELP } from "../types/code"

export type PartNumberFormErrors = {
    code?: string[]
    name?: string[]
    notes?: string[]
    dieId?: string[]
    position?: string[]
}

type PartNumberFormProps = {
    partNumber?: PartNumber
    dies: Die[]
    errors?: PartNumberFormErrors
    submitLabel: string
    cancelTo?: string
}

const SIDES = ["left", "right"] as const

// The part number that already takes each place of a die, leaving out the one being edited
function takenPlaces(die: Die, partNumberId?: number) {
    const taken = new Map<PartPosition, string>()
    for (const partNumber of die.partNumbers) {
        if (partNumber.id !== partNumberId) {
            taken.set(partNumber.position, partNumber.code)
        }
    }
    return taken
}

function hasFreePlace(die: Die, partNumberId?: number) {
    return takenPlaces(die, partNumberId).size < (die.kind === "LR" ? 2 : 1)
}

// The place a die gives when it is picked: center on a C die, and on an LR die
// the only free side, if just one is left
function placeFor(die: Die, partNumberId?: number): PartPosition | "" {
    if (die.kind === "C") {
        return "center"
    }
    const taken = takenPlaces(die, partNumberId)
    const free = SIDES.filter((side) => !taken.has(side))
    return free.length === 1 ? free[0] : ""
}

const fieldClass = `rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

export default function PartNumberForm({
    partNumber,
    dies,
    errors: actionErrors,
    submitLabel,
    cancelTo
}: PartNumberFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const { errors, onChange, onBlur, clearError } = useFieldErrors(
        PartNumberFieldsSchema.entries,
        actionErrors
    )

    // Only the dies with a free place, and the die the part number already has
    const choices = dies.filter(
        (die) => die.id === partNumber?.dieId || hasFreePlace(die, partNumber?.id)
    )
    const [dieId, setDieId] = useState(partNumber?.dieId ? String(partNumber.dieId) : "")
    const [position, setPosition] = useState<PartPosition | "">(partNumber?.position ?? "")
    const die = choices.find((choice) => String(choice.id) === dieId)
    const taken = die ? takenPlaces(die, partNumber?.id) : new Map<PartPosition, string>()

    function pickDie(id: string) {
        setDieId(id)
        const picked = choices.find((choice) => String(choice.id) === id)
        // Back on its own die, the part number keeps its place
        if (picked && picked.id === partNumber?.dieId && partNumber.position) {
            setPosition(partNumber.position)
        } else {
            setPosition(picked ? placeFor(picked, partNumber?.id) : "")
        }
        clearError("position")
    }

    return (
        <Form
            method="post"
            noValidate
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <div className="flex flex-col gap-1.5">
                <label htmlFor="code" className="text-sm font-semibold">
                    Código{" "}
                    <span aria-hidden="true" className="text-required">
                        *
                    </span>
                </label>
                <input
                    id="code"
                    name="code"
                    defaultValue={partNumber?.code}
                    placeholder="Ej. ESB3004D-AA"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.code)}
                    aria-describedby="code-help code-error"
                    className={`h-11 font-mono ${fieldClass}`}
                />
                <FieldError
                    id="code-error"
                    messages={errors?.code}
                    help={`El que ya usa la planta. Único, en mayúsculas. ${CODE_HELP}.`}
                    helpId="code-help"
                />
            </div>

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
                    defaultValue={partNumber?.name}
                    placeholder="Cómo se le dice a la pieza"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.name)}
                    aria-describedby="name-error"
                    className={`h-11 ${fieldClass}`}
                />
                <FieldError id="name-error" messages={errors?.name} />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="dieId" className="text-sm font-semibold">
                    Troquel
                </label>
                <select
                    id="dieId"
                    name="dieId"
                    value={dieId}
                    onChange={(event) => pickDie(event.currentTarget.value)}
                    aria-invalid={Boolean(errors?.dieId)}
                    aria-describedby="dieId-help dieId-error"
                    className={`h-11 font-mono ${fieldClass}`}
                >
                    <option value="">Sin troquel</option>
                    {choices.map((choice) => (
                        <option key={choice.id} value={choice.id}>
                            {choice.name} · {dieType(choice.kind, choice.piecesPerStroke)}
                            {choice.isActive ? "" : " (inactivo)"}
                        </option>
                    ))}
                </select>
                <FieldError
                    id="dieId-error"
                    messages={errors?.dieId}
                    help="Solo aparecen los troqueles con un lugar libre."
                    helpId="dieId-help"
                />
            </div>

            {die && (
                <fieldset
                    className="flex flex-col gap-2"
                    aria-describedby="position-help position-error"
                >
                    <legend className="mb-1.5 text-sm font-semibold">
                        Sale en{" "}
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    </legend>
                    {die.kind === "C" ? (
                        <>
                            {/* A C die has only the center: nothing to pick */}
                            <input type="hidden" name="position" value="center" />
                            <p className="rounded-lg border border-line bg-page px-3 py-2.5 text-sm">
                                <span className="font-semibold">
                                    Central · {die.piecesPerStroke} por golpe
                                </span>{" "}
                                <span className="text-ink-soft">
                                    — lo dice el tipo {dieType(die.kind, die.piecesPerStroke)} del
                                    troquel
                                </span>
                            </p>
                        </>
                    ) : (
                        <div className="grid grid-cols-2 gap-2">
                            {SIDES.map((side) => {
                                const takenBy = taken.get(side)
                                return (
                                    <label
                                        key={side}
                                        className={`btn-option flex min-h-11 flex-col items-center justify-center rounded-lg border px-3 py-1.5 text-sm font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-checked:ring-1 has-checked:ring-accent ${
                                            errors?.position ? "border-error" : "border-line-strong"
                                        } ${takenBy ? "cursor-not-allowed text-ink-soft" : "cursor-pointer"}`}
                                    >
                                        <span className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="position"
                                                value={side}
                                                checked={position === side}
                                                disabled={Boolean(takenBy)}
                                                onChange={() => setPosition(side)}
                                                className="size-4 accent-accent"
                                            />
                                            {positionLabels[side]}
                                        </span>
                                        {takenBy && (
                                            <span
                                                title={takenBy}
                                                className="max-w-full truncate font-mono text-xs font-normal"
                                            >
                                                ya es {takenBy}
                                            </span>
                                        )}
                                    </label>
                                )
                            })}
                        </div>
                    )}
                    <FieldError
                        id="position-error"
                        messages={errors?.position}
                        help={
                            die.kind === "LR"
                                ? "Cada lado de un LR es un número de parte distinto."
                                : undefined
                        }
                        helpId="position-help"
                    />
                </fieldset>
            )}

            <div className="flex flex-col gap-1.5">
                <label htmlFor="notes" className="text-sm font-semibold">
                    Notas
                </label>
                <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    defaultValue={partNumber?.notes ?? ""}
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
                    defaultChecked={partNumber?.isActive ?? true}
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

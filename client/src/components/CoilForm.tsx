import { useCallback, useState, type ReactNode } from "react"
import { CheckIcon, LockClosedIcon, PlusIcon } from "@heroicons/react/24/outline"
import { Form, Link, useNavigation } from "react-router"
import { safeParse } from "valibot"
import type { CoilFormErrors } from "../actions/coilActions"
import type { Material } from "../types"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { EditCoilFormSchema, grossWeight, NewCoilFormSchema, type Coil } from "../types/coil"
import { formatGrossWeight, formatMeasure, formatNumber } from "../utils/format"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"
import NewMaterialDialog from "./NewMaterialDialog"

type CoilFormProps = {
    // Without a coil it registers a new one; with it, it corrects that coil
    coil?: Coil
    materials: Material[]
    errors?: CoilFormErrors
    submitLabel: string
    cancelTo: string
}

const inputClass = `h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

type FieldProps = {
    name: keyof CoilFormErrors
    label: string
    required?: boolean
    help?: string
    errors?: CoilFormErrors
    children: (props: {
        id: string
        name: string
        "aria-invalid": boolean
        "aria-describedby": string
        "aria-required"?: "true"
    }) => ReactNode
}

// A label, its input, an optional help line and the field's error
function Field({ name, label, required, help, errors, children }: FieldProps) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={name} className="text-sm font-semibold">
                {label}
                {required && (
                    <>
                        {" "}
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    </>
                )}
            </label>
            {children({
                id: name,
                name,
                "aria-invalid": Boolean(errors?.[name]),
                "aria-describedby": `${name}-help ${name}-error`,
                "aria-required": required ? "true" : undefined
            })}
            <FieldError
                id={`${name}-error`}
                messages={errors?.[name]}
                help={help}
                helpId={`${name}-help`}
            />
        </div>
    )
}

export default function CoilForm({
    coil,
    materials,
    errors: actionErrors,
    submitLabel,
    cancelTo
}: CoilFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const isNew = !coil
    const { errors, onChange, onBlur, clearError } = useFieldErrors<keyof CoilFormErrors>(
        (isNew ? NewCoilFormSchema : EditCoilFormSchema).entries,
        actionErrors
    )

    // The measures feed the preview of the gross weight and the strokes
    const [measures, setMeasures] = useState({
        weightKg: coil ? String(coil.weightKg) : "",
        widthMm: coil ? String(coil.widthMm) : "",
        thicknessMm: coil ? String(coil.thicknessMm) : "",
        feedMm: coil ? String(coil.feedMm) : ""
    })
    const [materialId, setMaterialId] = useState(coil ? String(coil.materialId) : "")
    const [isMaterialDialogOpen, setIsMaterialDialogOpen] = useState(false)

    const onMaterialCreated = useCallback(
        (material: Material) => {
            setMaterialId(String(material.id))
            clearError("materialId")
            setIsMaterialDialogOpen(false)
        },
        [clearError]
    )

    function updateMeasure(event: React.FormEvent<HTMLFormElement>) {
        const target = event.target as HTMLInputElement
        if (target.name in measures) {
            setMeasures((current) => ({ ...current, [target.name]: target.value }))
        }
    }

    // A measure counts for the preview only when it passes its own rule, limits included,
    // so a number the server would reject never shows a result
    function validMeasure(name: keyof typeof measures) {
        const result = safeParse(NewCoilFormSchema.entries[name], measures[name])
        return result.success ? result.output : null
    }
    const width = validMeasure("widthMm")
    const thickness = validMeasure("thicknessMm")
    const feed = validMeasure("feedMm")
    const weight = validMeasure("weightKg")
    const gross = width && thickness && feed ? grossWeight(width, thickness, feed) : null
    const strokes = gross && weight ? Math.floor(weight / gross) : null

    return (
        <div className="flex flex-wrap items-start gap-5">
            <Form
                method="post"
                noValidate
                onChange={(event) => {
                    updateMeasure(event)
                    onChange(event)
                }}
                onBlur={onBlur}
                className="flex min-w-0 flex-[999_1_520px] flex-col gap-6 rounded-xl border border-line bg-white p-6"
            >
                <fieldset className="flex flex-col gap-4">
                    <legend className="mb-4 text-lg font-bold">Identificación</legend>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                        <Field
                            name="folio"
                            label="Folio"
                            required
                            help="El folio que asignó el sistema actual. No se puede repetir."
                            errors={errors}
                        >
                            {(props) => (
                                <input
                                    {...props}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    defaultValue={coil?.folio}
                                    className={`${inputClass} font-mono font-semibold`}
                                />
                            )}
                        </Field>
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <Field name="materialId" label="Material" required errors={errors}>
                                {(props) => (
                                    <select
                                        {...props}
                                        value={materialId}
                                        onChange={(event) => setMaterialId(event.target.value)}
                                        className={`${inputClass} font-mono`}
                                    >
                                        <option value="">Elige un material</option>
                                        {materials.map((material) => (
                                            <option key={material.id} value={material.id}>
                                                {material.code}
                                                {material.isActive ? "" : " (inactivo)"}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Field>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs text-ink-soft">
                                    Del catálogo de materiales
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setIsMaterialDialogOpen(true)}
                                    className="flex h-8 cursor-pointer items-center gap-1 rounded-md border border-line-strong bg-white px-2.5 text-xs font-semibold text-accent"
                                >
                                    <PlusIcon
                                        className="size-3.5"
                                        strokeWidth={2.5}
                                        aria-hidden="true"
                                    />
                                    Nuevo material
                                </button>
                            </div>
                        </div>
                        <Field name="invoice" label="Factura" required errors={errors}>
                            {(props) => (
                                <input
                                    {...props}
                                    autoComplete="off"
                                    defaultValue={coil?.invoice}
                                    className={inputClass}
                                />
                            )}
                        </Field>
                        <Field name="coilNumber" label="Número de rollo" required errors={errors}>
                            {(props) => (
                                <input
                                    {...props}
                                    autoComplete="off"
                                    defaultValue={coil?.coilNumber}
                                    className={inputClass}
                                />
                            )}
                        </Field>
                    </div>
                </fieldset>

                <div className="h-px bg-line" />

                <fieldset className="flex flex-col gap-4">
                    <legend className="mb-4 text-lg font-bold">
                        Medidas{" "}
                        <span className="text-sm font-normal text-ink-soft">
                            Con estas se calcula el gross weight
                        </span>
                    </legend>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-4">
                        <Field name="weightKg" label="Peso (kg)" required errors={errors}>
                            {(props) => (
                                <input
                                    {...props}
                                    inputMode="decimal"
                                    autoComplete="off"
                                    defaultValue={coil?.weightKg}
                                    className={`${inputClass} tabular-nums`}
                                />
                            )}
                        </Field>
                        <Field name="widthMm" label="Ancho (mm)" required errors={errors}>
                            {(props) => (
                                <input
                                    {...props}
                                    inputMode="decimal"
                                    autoComplete="off"
                                    defaultValue={coil?.widthMm}
                                    className={`${inputClass} tabular-nums`}
                                />
                            )}
                        </Field>
                        <Field name="thicknessMm" label="Espesor (mm)" required errors={errors}>
                            {(props) => (
                                <input
                                    {...props}
                                    inputMode="decimal"
                                    autoComplete="off"
                                    defaultValue={coil?.thicknessMm}
                                    className={`${inputClass} tabular-nums`}
                                />
                            )}
                        </Field>
                        {isNew ? (
                            <Field
                                name="feedMm"
                                label="Avance (mm)"
                                required
                                help="No se puede modificar después de guardar."
                                errors={errors}
                            >
                                {(props) => (
                                    <input
                                        {...props}
                                        inputMode="decimal"
                                        autoComplete="off"
                                        className={`${inputClass} tabular-nums`}
                                    />
                                )}
                            </Field>
                        ) : (
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <span className="text-sm font-semibold">Avance (mm)</span>
                                <p className="flex h-11 items-center gap-2 rounded-lg border border-line bg-page px-3 text-sm tabular-nums">
                                    <LockClosedIcon
                                        className="size-4 text-ink-soft"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                    {formatMeasure(coil.feedMm)}
                                </p>
                                <p className="text-xs text-ink-soft">
                                    El avance nunca se modifica.
                                </p>
                            </div>
                        )}
                    </div>
                </fieldset>

                <div className="h-px bg-line" />

                <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                    <Field
                        name="scrapPercent"
                        label="Scrap (%)"
                        required
                        help="Incluye puntas y colas. Se ajusta por rollo."
                        errors={errors}
                    >
                        {(props) => (
                            <input
                                {...props}
                                inputMode="decimal"
                                autoComplete="off"
                                defaultValue={coil ? coil.scrapPercent : 2}
                                className={`${inputClass} tabular-nums`}
                            />
                        )}
                    </Field>
                    <Field name="notes" label="Observaciones" help="Opcional" errors={errors}>
                        {(props) => (
                            <textarea
                                {...props}
                                rows={3}
                                maxLength={255}
                                defaultValue={coil?.notes ?? ""}
                                placeholder="Daños, etiqueta ilegible, ubicación…"
                                className={`w-full resize-y rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`}
                            />
                        )}
                    </Field>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-ink-soft">
                        {isNew
                            ? "Al guardar se registran la fecha y la hora."
                            : "El gross weight se vuelve a calcular con el mismo avance."}
                    </span>
                    <div className="flex gap-2.5">
                        <Link
                            to={cancelTo}
                            className="flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                        >
                            Cancelar
                        </Link>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitLabel}
                        </button>
                    </div>
                </div>
            </Form>

            <aside className="flex min-w-0 flex-[1_1_330px] flex-col gap-4">
                <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <h2 className="text-lg font-bold">Lo calcula la app</h2>
                    <div className="flex flex-col gap-1">
                        <p className="text-xs text-ink-soft">Gross weight</p>
                        <p className="text-[22px] font-bold">
                            <span className="font-mono break-all">
                                {gross ? formatGrossWeight(gross) : "—"}
                            </span>{" "}
                            <span className="text-sm font-medium whitespace-nowrap text-ink-soft">
                                kg por golpe
                            </span>
                        </p>
                        <p className="text-xs leading-relaxed text-ink-soft">
                            Ancho × espesor × avance × densidad del acero, 7.85 g/cm³
                        </p>
                    </div>
                    <div className="h-px bg-line" />
                    <div className="flex flex-col gap-1">
                        <p className="text-xs text-ink-soft">Golpes posibles</p>
                        <p className="text-[22px] font-bold break-all tabular-nums">
                            {strokes !== null ? formatNumber(strokes) : "—"}
                        </p>
                        <p className="text-xs leading-relaxed text-ink-soft">
                            Peso ÷ gross weight, redondeado hacia abajo
                        </p>
                    </div>
                    <p className="rounded-lg bg-page px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
                        Las piezas esperadas se calculan en la orden: golpes × piezas por golpe del
                        troquel × (100% − scrap del rollo).
                    </p>
                </section>

                <section className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
                    <h2 className="text-lg font-bold">Al editar un rollo con órdenes</h2>
                    <ul className="flex flex-col gap-2 text-sm">
                        {[
                            "Folio y material",
                            "Peso, ancho, espesor y scrap",
                            "Avance: nunca se modifica"
                        ].map((fields) => (
                            <li key={fields} className="flex items-center gap-2.5">
                                <LockClosedIcon
                                    className="size-4 shrink-0 text-ink-soft"
                                    strokeWidth={2}
                                    aria-label="Bloqueado:"
                                />
                                {fields}
                            </li>
                        ))}
                        <li className="flex items-center gap-2.5">
                            <CheckIcon
                                className="size-4 shrink-0 text-success"
                                strokeWidth={2.5}
                                aria-label="Se puede corregir:"
                            />
                            Factura, número de rollo y observaciones
                        </li>
                    </ul>
                </section>
            </aside>

            <NewMaterialDialog
                open={isMaterialDialogOpen}
                onClose={() => setIsMaterialDialogOpen(false)}
                onCreated={onMaterialCreated}
            />
        </div>
    )
}

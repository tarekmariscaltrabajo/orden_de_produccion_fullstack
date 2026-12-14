import {
    array,
    boolean,
    check,
    integer,
    maxLength,
    maxValue,
    minValue,
    nonEmpty,
    nullable,
    number,
    object,
    optional,
    picklist,
    pipe,
    string,
    transform,
    trim,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."
import { CoilSupplierSchema } from "./supplier"

export const COIL_STATUSES = ["available", "in_process", "partial", "consumed", "inactive"] as const
export type CoilStatus = (typeof COIL_STATUSES)[number]

export const coilStatusLabels: Record<CoilStatus, string> = {
    available: "Disponible",
    in_process: "En proceso",
    partial: "Parcial",
    consumed: "Consumido",
    inactive: "Inactivo"
}

export const CoilSchema = object({
    id: number(),
    folio: number(),
    materialId: number(),
    // Who sold it. Null for a coil without one; some answers leave it out
    supplierId: optional(nullable(number()), null),
    invoice: string(),
    coilNumber: string(),
    weightKg: number(),
    widthMm: number(),
    thicknessMm: number(),
    feedMm: number(),
    grossWeightKg: number(),
    scrapPercent: number(),
    strokes: number(),
    status: picklist(COIL_STATUSES),
    inactiveReason: nullable(string()),
    notes: nullable(string()),
    createdAt: string(),
    material: object({
        id: number(),
        code: string(),
        description: nullable(string()),
        isActive: boolean()
    }),
    supplier: optional(nullable(CoilSupplierSchema), null)
})

export type Coil = InferOutput<typeof CoilSchema>

// A coil in the list, with what its orders say: the steel it has for its next order (null
// while an order has it on a press, or when inactive), how many open and closed orders used
// it, and the open one with its press
export const CoilListItemSchema = object({
    ...CoilSchema.entries,
    availableKg: nullable(number()),
    orderCount: number(),
    openOrder: nullable(object({ id: number(), number: number(), pressNumber: number() }))
})

export type CoilListItem = InferOutput<typeof CoilListItemSchema>

export const CoilsResponseSchema = object({
    data: array(CoilListItemSchema),
    meta: PaginationSchema
})

export const CoilResponseSchema = object({
    data: CoilSchema
})

// Steel density in kg/mm³ (7.85 g/cm³). The server computes the gross weight that is saved;
// the form only shows a preview with the same formula
export const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6

export function grossWeight(widthMm: number, thicknessMm: number, feedMm: number) {
    return Number((widthMm * thicknessMm * feedMm * STEEL_DENSITY_KG_PER_MM3).toFixed(10))
}

// Whole strokes a weight gives, as the server counts them: in whole numbers, so an exact
// multiple does not lose a stroke to the rounding of the decimals
export function strokesOf(weightKg: number, grossWeightKg: number) {
    const weight = BigInt(Math.round(weightKg * 100)) * 100_000_000n
    const gross = BigInt(grossWeightKg.toFixed(10).replace(".", ""))
    return gross > 0n ? Number(weight / gross) : 0
}

// Reads a measure typed in the plant: a decimal comma or point, no thousands separator.
// A weight reads its commas as thousands: see weightOf
export function readNumber(text: string) {
    const normalized = text.trim().replace(",", ".")
    if (!/^\d+(\.\d+)?$/.test(normalized)) return NaN
    return Number(normalized)
}

// Reads a folio or an order number. They are written without commas: as a decimal comma,
// 9,000 would be folio 9
export const readFolio = (text: string) => (text.includes(",") ? NaN : readNumber(text))

// A weight as typed, or NaN: up to 2 decimals, with commas read as thousands, as the plant
// writes them: 1,250.5. A point may start or end it (.5, 5.). A number with commas does not
// start with 0, since 0,250 could be a decimal comma
export function weightOf(value: string) {
    const text = value.trim()
    if (/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return Number(text)
    if (/^[1-9]\d{0,2}(,\d{3})+(\.\d{0,2})?$/.test(text)) return Number(text.replaceAll(",", ""))
    return NaN
}

// The same check as the server: rounding to `decimals` leaves the number as it was.
// Counting the digits after the point fails for tiny numbers, which JavaScript writes as 1e-7
const hasDecimalsUpTo = (value: number, decimals: number) =>
    Number(value.toFixed(decimals)) === value

// A measure typed as text: required, a number from min to max, with up to `decimals` decimals.
// The same limits as the server
const measure = (
    label: string,
    unit: string,
    min: number,
    max: number,
    decimals: number,
    read = readNumber,
    format = "como 1.75 o 1,75, sin separar los miles"
) =>
    pipe(
        string(),
        trim(),
        nonEmpty(`Escribe ${label}.`),
        transform(read),
        number(`${capitalize(label)} debe ser un número ${format}.`),
        minValue(
            min,
            `${capitalize(label)} debe ser de al menos ${min.toLocaleString("es-MX")} ${unit}.`
        ),
        maxValue(
            max,
            `${capitalize(label)} puede ser hasta ${max.toLocaleString("es-MX")} ${unit}.`
        ),
        check(
            (value) => hasDecimalsUpTo(value, decimals),
            `${capitalize(label)} puede tener hasta ${decimals} decimales.`
        )
    )

function capitalize(text: string) {
    const [first, ...rest] = text
    return first.toUpperCase() + rest.join("")
}

const text = (label: string) =>
    pipe(
        string(),
        trim(),
        nonEmpty(`Escribe ${label}.`),
        maxLength(50, `${capitalize(label)} puede tener hasta 50 caracteres.`)
    )

const coilFields = {
    folio: pipe(
        string(),
        trim(),
        nonEmpty("Escribe el folio."),
        transform(readFolio),
        number("El folio debe ser un número entero, sin comas."),
        integer("El folio debe ser un número entero."),
        minValue(1, "El folio debe ser mayor que 0."),
        maxValue(2147483647, "El folio es demasiado grande.")
    ),
    materialId: pipe(string(), nonEmpty("Elige el material."), transform(Number)),
    // Optional while the coils of before get theirs: empty is none
    supplierId: pipe(
        optional(string(), ""),
        transform((value) => (value === "" ? null : Number(value)))
    ),
    invoice: text("la factura"),
    coilNumber: text("el número de rollo"),
    weightKg: measure(
        "el peso",
        "kg",
        1,
        50000,
        2,
        weightOf,
        "con hasta 2 decimales, como 1250.5 o 1,250.5"
    ),
    widthMm: measure("el ancho", "mm", 10, 3000, 4),
    thicknessMm: measure("el espesor", "mm", 0.1, 50, 4),
    scrapPercent: pipe(
        string(),
        trim(),
        nonEmpty("Escribe el scrap."),
        transform(readNumber),
        number("El scrap debe ser un número, como 2 o 2.5."),
        minValue(0, "El scrap no puede ser negativo."),
        maxValue(99.99, "El scrap puede ser hasta 99.99 %."),
        check((value) => hasDecimalsUpTo(value, 2), "El scrap puede tener hasta 2 decimales.")
    ),
    notes: pipe(
        optional(string(), ""),
        trim(),
        maxLength(255, "Las observaciones pueden tener hasta 255 caracteres."),
        transform((value) => value || null)
    )
}

// What the register form sends: the same as the label, feed included
export const NewCoilFormSchema = object({
    ...coilFields,
    feedMm: measure("el avance", "mm", 10, 6000, 4)
})

// What the edit form sends: the feed never changes, so it is not part of it
export const EditCoilFormSchema = object(coilFields)

export type NewCoilInput = InferOutput<typeof NewCoilFormSchema>
export type EditCoilInput = InferOutput<typeof EditCoilFormSchema>

export const DeactivateFormSchema = object({
    reason: pipe(
        string(),
        trim(),
        nonEmpty("Escribe el motivo de la baja."),
        maxLength(255, "El motivo puede tener hasta 255 caracteres.")
    )
})

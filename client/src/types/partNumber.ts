import {
    array,
    boolean,
    check,
    forward,
    maxLength,
    nonEmpty,
    nullable,
    number,
    object,
    optional,
    partialCheck,
    picklist,
    pipe,
    string,
    toUpperCase,
    transform,
    trim,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."
import { DIE_KINDS, PART_POSITIONS } from "./die"

export type PartPosition = (typeof PART_POSITIONS)[number]

export const positionLabels: Record<PartPosition, string> = {
    left: "IZQ",
    right: "DER",
    center: "Central"
}

// A finished piece (PT). Its stock is not stored here: it will come from the orders
export const PartNumberSchema = object({
    id: number(),
    code: string(),
    name: string(),
    notes: nullable(string()),
    isActive: boolean(),
    dieId: nullable(number()),
    position: nullable(picklist(PART_POSITIONS)),
    die: nullable(
        object({
            id: number(),
            name: string(),
            kind: picklist(DIE_KINDS),
            piecesPerStroke: number(),
            isActive: boolean()
        })
    )
})

export type PartNumber = InferOutput<typeof PartNumberSchema>

// In the list, each one with its finished product stock
export const PartNumbersResponseSchema = object({
    data: array(object({ ...PartNumberSchema.entries, stockPieces: number() })),
    meta: PaginationSchema
})

export const PartNumberResponseSchema = object({
    data: PartNumberSchema
})

// The fields of the part number form, each with its own rules
export const PartNumberFieldsSchema = object({
    code: pipe(
        string(),
        trim(),
        toUpperCase(),
        nonEmpty("Escribe el código."),
        maxLength(50, "El código puede tener hasta 50 caracteres.")
    ),
    name: pipe(
        string(),
        trim(),
        nonEmpty("Escribe el nombre."),
        maxLength(150, "El nombre puede tener hasta 150 caracteres.")
    ),
    notes: pipe(string(), trim(), maxLength(255, "Las notas pueden tener hasta 255 caracteres.")),
    isActive: optional(string()),
    // Empty means no die
    dieId: pipe(
        optional(string(), ""),
        transform((value) => (value === "" ? null : Number(value)))
    ),
    position: pipe(
        optional(string(), ""),
        check(
            (value) => value === "" || (PART_POSITIONS as readonly string[]).includes(value),
            "Elige de qué lado sale."
        ),
        transform((value) => (value === "" ? null : (value as PartPosition)))
    )
})

// What the part number form sends. An unchecked checkbox is not sent at all
export const PartNumberFormSchema = pipe(
    PartNumberFieldsSchema,
    // An LR die needs its side. A C die always sends center
    forward(
        partialCheck(
            [["dieId"], ["position"]],
            ({ dieId, position }) => dieId === null || position !== null,
            "Elige de qué lado sale."
        ),
        ["position"]
    ),
    transform(({ code, name, notes, isActive, dieId, position }) => ({
        code,
        name,
        notes: notes || null,
        isActive: isActive === "on",
        dieId,
        position: dieId === null ? null : position
    }))
)

export type PartNumberInput = InferOutput<typeof PartNumberFormSchema>

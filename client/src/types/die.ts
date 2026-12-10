import {
    array,
    boolean,
    check,
    maxLength,
    nonEmpty,
    nullable,
    number,
    object,
    optional,
    picklist,
    pipe,
    regex,
    string,
    transform,
    trim,
    type InferOutput
} from "valibot"
import { codeSchema } from "./code"
import { PaginationSchema } from "."

// LR makes a left and a right piece per stroke: two part numbers.
// C makes its pieces alike, at the center: one part number
export const DIE_KINDS = ["LR", "C"] as const
export type DieKind = (typeof DIE_KINDS)[number]

export const PART_POSITIONS = ["left", "right", "center"] as const

// The pieces per stroke a C die can make, for now: C1, C2 and C4. The same as the server
export const PIECES_PER_STROKE = [1, 2, 4]

export const isValidPieces = (pieces: number) => PIECES_PER_STROKE.includes(pieces)

export const DiePartNumberSchema = object({
    id: number(),
    code: string(),
    name: string(),
    position: picklist(PART_POSITIONS),
    isActive: boolean()
})

// A press the die can run on
export const DiePressSchema = object({
    id: number(),
    number: number(),
    isActive: boolean()
})

export type DiePress = InferOutput<typeof DiePressSchema>

// The material of the coils that run on the die
export const DieMaterialSchema = object({
    id: number(),
    code: string(),
    isActive: boolean()
})

export const DieSchema = object({
    id: number(),
    name: string(),
    kind: picklist(DIE_KINDS),
    piecesPerStroke: number(),
    speedGpm: nullable(number()),
    notes: nullable(string()),
    isActive: boolean(),
    partNumbers: array(DiePartNumberSchema),
    presses: array(DiePressSchema),
    materialId: nullable(number()),
    material: nullable(DieMaterialSchema)
})

export type Die = InferOutput<typeof DieSchema>

export const DiesResponseSchema = object({
    data: array(DieSchema),
    meta: PaginationSchema
})

export const DieResponseSchema = object({
    data: DieSchema
})

// How the plant writes the type: LR, or C and the pieces per stroke (C2, C4...)
export function dieType(kind: DieKind, piecesPerStroke: number) {
    return kind === "LR" ? "LR" : `C${piecesPerStroke}`
}

// What a C die makes per stroke, as an order says it: 1 central, 2 centrales
export function centerPieces(piecesPerStroke: number) {
    return `${piecesPerStroke} ${piecesPerStroke === 1 ? "central" : "centrales"}`
}

export function dieTypeDescription(kind: DieKind, piecesPerStroke: number) {
    if (kind === "LR") {
        return "IZQ + DER"
    }
    return centerPieces(piecesPerStroke)
}

// The type the name ends with, like TRP-TI-P42-104-C2. Undefined when it ends with
// neither, or with a C the app does not take yet, like C16
export function typeFromName(name: string): { kind: DieKind; piecesPerStroke: number } | undefined {
    const upper = name.trim().toUpperCase()
    if (/-LR$/.test(upper)) {
        return { kind: "LR", piecesPerStroke: 1 }
    }
    const center = /-C(\d{1,2})$/.exec(upper)
    if (center && isValidPieces(Number(center[1]))) {
        return { kind: "C", piecesPerStroke: Number(center[1]) }
    }
    return undefined
}

// The fields of the die form, each with its own rules. The same limits as the server
export const DieFieldsSchema = object({
    name: codeSchema("nombre", 80),
    kind: pipe(
        optional(string(), ""),
        nonEmpty("Elige el tipo."),
        check((value) => (DIE_KINDS as readonly string[]).includes(value), "Elige el tipo."),
        transform((value) => value as DieKind)
    ),
    piecesPerStroke: pipe(
        string(),
        trim(),
        nonEmpty("Escribe las piezas por golpe."),
        regex(/^\d+$/, "Las piezas por golpe deben ser un número entero."),
        transform(Number),
        check(isValidPieces, "Las piezas por golpe pueden ser 1, 2 o 4.")
    ),
    speedGpm: pipe(
        optional(string(), ""),
        trim(),
        check(
            (value) => value === "" || /^\d+$/.test(value),
            "La velocidad debe ser un número entero."
        ),
        transform((value) => (value === "" ? null : Number(value))),
        check(
            (value) => value === null || (value >= 1 && value <= 2000),
            "La velocidad debe ser de 1 a 2000 golpes por minuto."
        )
    ),
    notes: pipe(
        optional(string(), ""),
        trim(),
        maxLength(255, "Las notas pueden tener hasta 255 caracteres.")
    ),
    isActive: optional(string())
})

// What the die form sends. An unchecked checkbox is not sent at all. The presses come as
// a list, one id for each checked box, and an empty list takes them all away
export const DieFormSchema = pipe(
    object({
        ...DieFieldsSchema.entries,
        pressIds: optional(array(pipe(string(), regex(/^\d+$/), transform(Number))), []),
        // The material's id, or empty for none
        materialId: pipe(
            optional(string(), ""),
            regex(/^\d*$/),
            transform((value) => (value === "" ? null : Number(value)))
        )
    }),
    transform(
        ({ name, kind, piecesPerStroke, speedGpm, notes, isActive, pressIds, materialId }) => ({
            name,
            kind,
            // An LR always makes 1 piece of each side
            piecesPerStroke: kind === "LR" ? 1 : piecesPerStroke,
            speedGpm,
            notes: notes || null,
            isActive: isActive === "on",
            pressIds,
            materialId
        })
    )
)

export type DieInput = InferOutput<typeof DieFormSchema>

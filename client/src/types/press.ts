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
    pipe,
    regex,
    string,
    transform,
    trim,
    picklist,
    type InferOutput
} from "valibot"
import { DIE_KINDS } from "./die"

// The lot of an order carries the press number with 2 digits. The same as the server
export const MAX_PRESS_NUMBER = 99

export const PressSchema = object({
    id: number(),
    number: number(),
    notes: nullable(string()),
    isActive: boolean()
})

export type Press = InferOutput<typeof PressSchema>

// The list also says how many active dies can run on each press, and how many open or closed
// orders use it: while it has any, its number stays
export const PressListItemSchema = object({
    ...PressSchema.entries,
    dieCount: number(),
    orderCount: number()
})

export type PressListItem = InferOutput<typeof PressListItemSchema>

export const PressesResponseSchema = object({
    data: array(PressListItemSchema)
})

// A die that can run on a press
export const PressDieSchema = object({
    id: number(),
    name: string(),
    kind: picklist(DIE_KINDS),
    piecesPerStroke: number(),
    isActive: boolean()
})

// One press, with the dies that can run on it, by name and inactive ones too
export const PressDetailResponseSchema = object({
    data: object({
        ...PressSchema.entries,
        orderCount: number(),
        dies: array(PressDieSchema)
    })
})

export const PressResponseSchema = object({
    data: PressSchema
})

// The fields of the press form, each with its own rules
export const PressFieldsSchema = object({
    number: pipe(
        string(),
        trim(),
        nonEmpty("Escribe el número."),
        regex(/^\d+$/, "El número debe ser un número entero."),
        transform(Number),
        check(
            (value) => value >= 1 && value <= MAX_PRESS_NUMBER,
            `El número va del 1 al ${MAX_PRESS_NUMBER}.`
        )
    ),
    notes: pipe(string(), trim(), maxLength(255, "Las notas pueden tener hasta 255 caracteres.")),
    isActive: optional(string())
})

// What the press form sends. An unchecked checkbox is not sent at all
export const PressFormSchema = pipe(
    PressFieldsSchema,
    transform(({ number, notes, isActive }) => ({
        number,
        notes: notes || null,
        isActive: isActive === "on"
    }))
)

export type PressInput = InferOutput<typeof PressFormSchema>

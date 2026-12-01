import {
    array,
    boolean,
    maxLength,
    nonEmpty,
    nullable,
    number,
    object,
    optional,
    pipe,
    string,
    toUpperCase,
    transform,
    trim,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."

// A finished piece (PT). Its stock is not stored here: it will come from the orders
export const PartNumberSchema = object({
    id: number(),
    code: string(),
    name: string(),
    notes: nullable(string()),
    isActive: boolean()
})

export type PartNumber = InferOutput<typeof PartNumberSchema>

export const PartNumbersResponseSchema = object({
    data: array(PartNumberSchema),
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
    isActive: optional(string())
})

// What the part number form sends. An unchecked checkbox is not sent at all
export const PartNumberFormSchema = pipe(
    PartNumberFieldsSchema,
    transform(({ code, name, notes, isActive }) => ({
        code,
        name,
        notes: notes || null,
        isActive: isActive === "on"
    }))
)

export type PartNumberInput = InferOutput<typeof PartNumberFormSchema>

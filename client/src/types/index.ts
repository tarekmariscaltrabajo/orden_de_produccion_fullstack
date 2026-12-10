import {
    array,
    boolean,
    maxLength,
    nullable,
    number,
    object,
    optional,
    pipe,
    string,
    transform,
    trim,
    type InferOutput
} from "valibot"
import { codeSchema } from "./code"

export const PaginationSchema = object({
    page: number(),
    limit: number(),
    total: number(),
    totalPages: number()
})

export type Pagination = InferOutput<typeof PaginationSchema>

// The die a material is for: its coils run on it. Set from the die
export const MaterialDieSchema = object({
    id: number(),
    name: string(),
    isActive: boolean()
})

export const MaterialSchema = object({
    id: number(),
    code: string(),
    description: nullable(string()),
    isActive: boolean(),
    // Null while no die has it. Some answers leave it out, like a coil's material
    die: optional(nullable(MaterialDieSchema), null)
})

export type Material = InferOutput<typeof MaterialSchema>

// The list also says how many coils of each material are in use (every status but inactive)
export const MaterialListItemSchema = object({
    ...MaterialSchema.entries,
    coilCount: number()
})

export const MaterialsResponseSchema = object({
    data: array(MaterialListItemSchema),
    meta: PaginationSchema
})

export const MaterialResponseSchema = object({
    data: MaterialSchema
})

// The fields of the material form, each with its own rules
export const MaterialFieldsSchema = object({
    code: codeSchema("código", 50),
    description: pipe(
        string(),
        trim(),
        maxLength(255, "La descripción puede tener hasta 255 caracteres.")
    ),
    isActive: optional(string())
})

// What the material form sends. An unchecked checkbox is not sent at all
export const MaterialFormSchema = pipe(
    MaterialFieldsSchema,
    transform(({ code, description, isActive }) => ({
        code,
        description: description || null,
        isActive: isActive === "on"
    }))
)

export type MaterialInput = InferOutput<typeof MaterialFormSchema>

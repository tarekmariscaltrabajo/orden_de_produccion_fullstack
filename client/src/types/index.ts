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

export const PaginationSchema = object({
    page: number(),
    limit: number(),
    total: number(),
    totalPages: number()
})

export type Pagination = InferOutput<typeof PaginationSchema>

export const MaterialSchema = object({
    id: number(),
    code: string(),
    description: nullable(string()),
    isActive: boolean()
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
    code: pipe(
        string(),
        trim(),
        toUpperCase(),
        nonEmpty("Escribe el código."),
        maxLength(50, "El código puede tener hasta 50 caracteres.")
    ),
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

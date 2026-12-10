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
    transform,
    trim,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."

// Who sells the steel: the supplier on a coil's invoice
export const SupplierSchema = object({
    id: number(),
    name: string(),
    notes: nullable(string()),
    isActive: boolean()
})

export type Supplier = InferOutput<typeof SupplierSchema>

// The list also says how many coils of each supplier are in use (every status but inactive)
export const SupplierListItemSchema = object({
    ...SupplierSchema.entries,
    coilCount: number()
})

export const SuppliersResponseSchema = object({
    data: array(SupplierListItemSchema),
    meta: PaginationSchema
})

export const SupplierResponseSchema = object({
    data: SupplierSchema
})

// The supplier a new coil of a material most likely comes from, if any
export const LastSupplierResponseSchema = object({
    data: nullable(SupplierSchema)
})

// The supplier that goes along with a coil. Null for a coil without one
export const CoilSupplierSchema = object({
    id: number(),
    name: string(),
    isActive: boolean()
})

// The fields of the supplier form, each with its own rules. The name is saved as the server
// saves it: trimmed, each run of spaces as one
export const SupplierFieldsSchema = object({
    name: pipe(
        string(),
        transform((value) => value.trim().replace(/\s+/g, " ")),
        nonEmpty("Escribe el nombre."),
        maxLength(100, "El nombre puede tener hasta 100 caracteres.")
    ),
    notes: pipe(
        optional(string(), ""),
        trim(),
        maxLength(255, "Las notas pueden tener hasta 255 caracteres.")
    ),
    isActive: optional(string())
})

// What the supplier form sends. An unchecked checkbox is not sent at all
export const SupplierFormSchema = pipe(
    SupplierFieldsSchema,
    transform(({ name, notes, isActive }) => ({
        name,
        notes: notes || null,
        isActive: isActive === "on"
    }))
)

export type SupplierInput = InferOutput<typeof SupplierFormSchema>

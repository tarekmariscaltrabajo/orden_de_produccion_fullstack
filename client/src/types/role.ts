import {
    array,
    boolean,
    maxLength,
    nonEmpty,
    number,
    object,
    picklist,
    pipe,
    string,
    transform,
    type InferOutput
} from "valibot"
import { PERMISSIONS, RoleSchema } from "./user"

// A role with what it can do and its active users
export const RoleDetailSchema = object({
    ...RoleSchema.entries,
    permissions: array(picklist(PERMISSIONS)),
    isActive: boolean(),
    userCount: number()
})

export type Role = InferOutput<typeof RoleDetailSchema>

export const RolesResponseSchema = object({ data: array(RoleDetailSchema) })
export const RoleResponseSchema = object({ data: RoleDetailSchema })

// The role form. Without any permission it only looks things up, which is fine
export const RoleFieldsSchema = object({
    name: pipe(
        string(),
        transform((value) => value.trim().replace(/\s+/g, " ")),
        nonEmpty("Escribe el nombre del rol."),
        maxLength(50, "El nombre puede tener hasta 50 caracteres.")
    ),
    permissions: array(picklist(PERMISSIONS))
})

export type RoleInput = InferOutput<typeof RoleFieldsSchema>

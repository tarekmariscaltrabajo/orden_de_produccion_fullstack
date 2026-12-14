import {
    array,
    boolean,
    maxLength,
    minLength,
    nonEmpty,
    nullable,
    number,
    object,
    picklist,
    pipe,
    regex,
    string,
    transform,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."

// Who did something. Null for what nobody did, or for what was done before the app had users
export const PersonSchema = nullable(object({ id: number(), name: string() }))

export type Person = InferOutput<typeof PersonSchema>

// What a role can be allowed to do, as the server names it
export const PERMISSIONS = [
    "capture_hours",
    "manage_orders",
    "manage_coils",
    "record_exits",
    "authorize_material",
    "deactivate",
    "adjust_stock",
    "manage_catalogs"
] as const

export type Permission = (typeof PERMISSIONS)[number]

// The administrator's role manages the users, and signs in with a password instead of a PIN
export const RoleSchema = object({ id: number(), name: string(), isAdmin: boolean() })

// mustChangeSecret: they have a temporary PIN and have to pick their own when they come in
const userEntries = {
    id: number(),
    username: string(),
    name: string(),
    role: RoleSchema,
    mustChangeSecret: boolean()
}

// Who is in, with what they can do
export const SignedInUserSchema = object({
    ...userEntries,
    role: object({ ...RoleSchema.entries, permissions: array(picklist(PERMISSIONS)) })
})

export type SignedInUser = InferOutput<typeof SignedInUserSchema>

export const SignedInUserResponseSchema = object({ data: SignedInUserSchema })

export const UserSchema = object({
    ...userEntries,
    isActive: boolean(),
    // Null until they first sign in
    lastLoginAt: nullable(string())
})

export type User = InferOutput<typeof UserSchema>

export const UsersResponseSchema = object({ data: array(UserSchema), meta: PaginationSchema })
export const UserResponseSchema = object({ data: UserSchema })

// Saving a user may give them a temporary PIN or password. It comes only in that answer
export const SavedUserResponseSchema = object({
    data: UserSchema,
    temporarySecret: nullable(string())
})

export type SavedUser = { user: User; temporarySecret: string | null }

// The username as the server saves it: lowercase and without accents
export const normalUsername = (value: string) =>
    value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

// The fields of the user form, each with its own rules: the same the server has
export const UserFieldsSchema = object({
    username: pipe(
        string(),
        transform(normalUsername),
        nonEmpty("Escribe el usuario."),
        minLength(2, "El usuario lleva al menos 2 caracteres."),
        maxLength(30, "El usuario puede tener hasta 30 caracteres."),
        regex(
            /^[a-z0-9][a-z0-9._-]*[a-z0-9]$/,
            "Usa letras, números, punto o guion, sin espacios, y empieza y termina con letra o número."
        )
    ),
    name: pipe(
        string(),
        transform((value) => value.trim().replace(/\s+/g, " ")),
        nonEmpty("Escribe el nombre."),
        maxLength(80, "El nombre puede tener hasta 80 caracteres.")
    ),
    roleId: pipe(string(), regex(/^[1-9]\d*$/, "Elige un rol."), transform(Number))
})

export type UserInput = InferOutput<typeof UserFieldsSchema>

export const isPin = (value: string) => /^\d{4}$/.test(value)

// The PINs anyone would try first, which the server turns down: 0000, 1234, 4321
export function isEasyPin(pin: string) {
    const steps = [...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i]))
    return [0, 1, -1].includes(steps[0]) && steps.every((step) => step === steps[0])
}

export const MIN_PASSWORD = 8

// What each one signs in with, for the texts of the screens
export const secretNoun = (isAdmin: boolean) => (isAdmin ? "contraseña" : "PIN")

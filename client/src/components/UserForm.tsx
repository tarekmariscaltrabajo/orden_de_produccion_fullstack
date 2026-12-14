import { useState } from "react"
import { Form, Link, useNavigation } from "react-router"
import { useFieldErrors } from "../hooks/useFieldErrors"
import type { Role } from "../types/role"
import { secretNoun, UserFieldsSchema, type User } from "../types/user"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

export type UserFormErrors = {
    username?: string[]
    name?: string[]
    roleId?: string[]
}

type UserFormProps = {
    user?: User
    roles: Role[]
    errors?: UserFormErrors
    submitLabel: string
    cancelTo?: string
    // Why the role cannot change, like for the only administrator
    roleLocked?: string
}

const inputClass = `h-11 rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-page disabled:text-ink-soft ${invalidField}`

const Required = () => (
    <span aria-hidden="true" className="text-required">
        *
    </span>
)

export default function UserForm({
    user,
    roles,
    errors: actionErrors,
    submitLabel,
    cancelTo,
    roleLocked
}: UserFormProps) {
    const navigation = useNavigation()
    const isSubmitting =
        navigation.state === "submitting" && navigation.formData?.get("intent") === "save"
    const { errors, onChange, onBlur } = useFieldErrors(UserFieldsSchema.entries, actionErrors)
    const [roleId, setRoleId] = useState(String(user?.role.id ?? roles[0]?.id ?? ""))

    // An administrator has a password and everyone else a PIN: crossing over gives a new one
    const isAdmin = roles.find((role) => String(role.id) === roleId)?.isAdmin ?? false
    const getsNewSecret = user !== undefined && isAdmin !== user.role.isAdmin
    const roleHelp =
        roleLocked ??
        (getsNewSecret
            ? `Al guardar, la app le da ${isAdmin ? "una contraseña" : "un PIN"} temporal y su ${secretNoun(!isAdmin)} deja de servir.`
            : isAdmin
              ? "Entra con contraseña y maneja a los usuarios."
              : "Entra con un PIN de 4 números.")

    return (
        <Form
            method="post"
            noValidate
            onChange={onChange}
            onBlur={onBlur}
            className="flex flex-col gap-4"
        >
            <input type="hidden" name="intent" value="save" />
            <div className="flex flex-col gap-1.5">
                <label htmlFor="username" className="text-sm font-semibold">
                    Usuario <Required />
                </label>
                <input
                    id="username"
                    name="username"
                    defaultValue={user?.username}
                    placeholder="Ej. juan"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-required="true"
                    aria-invalid={Boolean(errors?.username)}
                    aria-describedby="username-help username-error"
                    className={inputClass}
                />
                <FieldError
                    id="username-error"
                    messages={errors?.username}
                    help="Con el que entra. No se repite; se guarda en minúsculas y sin acentos."
                    helpId="username-help"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="name" className="text-sm font-semibold">
                    Nombre <Required />
                </label>
                <input
                    id="name"
                    name="name"
                    defaultValue={user?.name}
                    placeholder="Ej. Juan Pérez"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={Boolean(errors?.name)}
                    aria-describedby="name-help name-error"
                    className={inputClass}
                />
                <FieldError
                    id="name-error"
                    messages={errors?.name}
                    help="El que sale en lo que haga."
                    helpId="name-help"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="roleId" className="text-sm font-semibold">
                    Rol <Required />
                </label>
                <select
                    id="roleId"
                    name="roleId"
                    value={roleId}
                    onChange={(event) => setRoleId(event.target.value)}
                    disabled={Boolean(roleLocked)}
                    aria-required="true"
                    aria-invalid={Boolean(errors?.roleId)}
                    aria-describedby="roleId-help roleId-error"
                    className={inputClass}
                >
                    {roles.map((role) => (
                        <option key={role.id} value={role.id}>
                            {role.name}
                            {role.isActive ? "" : " (inactivo)"}
                        </option>
                    ))}
                </select>
                {/* A disabled field is not sent */}
                {roleLocked && <input type="hidden" name="roleId" value={roleId} />}
                <FieldError
                    id="roleId-error"
                    messages={errors?.roleId}
                    help={roleHelp}
                    helpId="roleId-help"
                />
            </div>

            <div className="flex justify-end gap-2.5">
                {cancelTo && (
                    <Link
                        to={cancelTo}
                        className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        Cancelar
                    </Link>
                )}
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                    {isSubmitting ? "Guardando..." : submitLabel}
                </button>
            </div>
        </Form>
    )
}

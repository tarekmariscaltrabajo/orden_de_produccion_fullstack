import { useEffect, useRef } from "react"
import { Form, Link, useLocation, useNavigation } from "react-router"
import type { RoleFormErrors } from "../actions/roleActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import { RoleFieldsSchema, type Role } from "../types/role"
import { permissionLabels } from "../utils/permissions"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"

type RoleFormProps = {
    // Without one, the form is of a new role
    role?: Role
    errors?: RoleFormErrors
    conflict?: string
}

const secondary =
    "btn-secondary flex h-11 cursor-pointer items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
const checkRow = "flex min-h-11 items-center gap-2.5 text-sm"

const usersText = (count: number) =>
    count === 1 ? "1 usuario activo lo tiene" : `${count} usuarios activos lo tienen`

// A role's name and what it can do, under the table
export default function RoleForm({ role, errors: actionErrors, conflict }: RoleFormProps) {
    const isBusy = useNavigation().state === "submitting"
    const { search } = useLocation()
    const { errors, onChange, onBlur } = useFieldErrors(
        { name: RoleFieldsSchema.entries.name },
        actionErrors
    )

    // It opens under the table, out of view on a small screen
    const sectionRef = useRef<HTMLElement>(null)
    const titleRef = useRef<HTMLHeadingElement>(null)
    useEffect(() => {
        titleRef.current?.focus({ preventScroll: true })
        sectionRef.current?.scrollIntoView({ block: "nearest" })
    }, [])

    return (
        <section
            ref={sectionRef}
            className="flex min-w-0 flex-[999_1_520px] scroll-my-6 flex-col gap-4 rounded-xl border border-line bg-white p-5"
        >
            <h2 ref={titleRef} tabIndex={-1} className="text-lg font-bold outline-none">
                {role ? `Editar rol: ${role.name}` : "Nuevo rol"}
            </h2>
            {conflict && (
                <p
                    role="alert"
                    className="rounded-lg border border-warning/40 bg-warning-bg px-3 py-2.5 text-sm text-warning-text"
                >
                    {conflict}
                </p>
            )}
            <Form
                id="role-form"
                method="post"
                noValidate
                onChange={onChange}
                onBlur={onBlur}
                className="flex flex-col gap-4"
            >
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="name" className="text-sm font-semibold">
                        Nombre{" "}
                        <span aria-hidden="true" className="text-required">
                            *
                        </span>
                    </label>
                    <input
                        id="name"
                        name="name"
                        defaultValue={role?.name}
                        placeholder="Ej. Jefe de calidad"
                        autoComplete="off"
                        aria-required="true"
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby="name-error"
                        className={`h-11 max-w-80 rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`}
                    />
                    <FieldError id="name-error" messages={errors.name} />
                </div>
                <fieldset className="min-w-0">
                    <legend className="mb-1 text-sm font-semibold">Qué puede hacer</legend>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-x-5">
                        <label className={`${checkRow} text-ink-soft`}>
                            <input
                                type="checkbox"
                                checked
                                disabled
                                className="size-4.5 shrink-0 accent-accent"
                            />
                            Consultar todo (siempre)
                        </label>
                        {permissionLabels.map(({ key, label, note }) => (
                            <label key={key} className={`${checkRow} cursor-pointer`}>
                                <input
                                    type="checkbox"
                                    name="permissions"
                                    value={key}
                                    defaultChecked={role?.permissions.includes(key)}
                                    className="size-4.5 shrink-0 accent-accent"
                                />
                                <span>
                                    {label}
                                    {note && (
                                        <span className="block text-xs text-ink-soft">{note}</span>
                                    )}
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>
            </Form>

            <div className="flex flex-wrap items-center gap-2.5">
                <button
                    type="submit"
                    form="role-form"
                    name="intent"
                    value="save"
                    disabled={isBusy}
                    className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                    {role ? "Guardar cambios" : "Crear rol"}
                </button>
                <Link to={`/administracion/roles${search}`} className={secondary}>
                    Cancelar
                </Link>
                {role && (!role.isActive || role.userCount === 0) && (
                    <Form method="post" className="sm:ml-auto">
                        <button
                            type="submit"
                            name="intent"
                            value={role.isActive ? "deactivate" : "activate"}
                            disabled={isBusy}
                            className={`${secondary} ${role.isActive ? "text-error" : ""}`}
                        >
                            {role.isActive ? "Desactivar" : "Activar"}
                        </button>
                    </Form>
                )}
            </div>
            <p className="text-xs text-ink-soft">
                {!role
                    ? "Al guardarlo, ya se le puede poner a un usuario."
                    : !role.isActive
                      ? "Está inactivo: no se le puede poner a nadie hasta activarlo."
                      : role.userCount > 0
                        ? `${usersText(role.userCount)}: el cambio les aplica de inmediato.`
                        : "Ningún usuario activo lo tiene."}
            </p>
        </section>
    )
}

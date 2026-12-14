import type { ReactNode } from "react"
import { CheckIcon, PlusIcon } from "@heroicons/react/24/outline"
import { Form, Link, Outlet, useLoaderData, useMatch, useSubmit } from "react-router"
import type { rolesLoader } from "../loaders/roleLoaders"
import type { Role } from "../types/role"
import { permissionLabels } from "../utils/permissions"

// What every role can do, and what only the administrator can, have no permission of their own
const rows: { label: string; note?: string; allowed: (role: Role) => boolean }[] = [
    {
        label: "Consultar todo",
        note: "Rollos, órdenes, existencia y trazabilidad",
        allowed: () => true
    },
    ...permissionLabels.map(({ key, label, note }) => ({
        label,
        note,
        allowed: (role: Role) => role.permissions.includes(key)
    })),
    { label: "Usuarios, roles y bitácora", allowed: (role) => role.isAdmin }
]

// The action stays at the left while the roles scroll, when there are many
const sticky = "sticky left-0 z-10"
const cell = "border-b border-line px-3 py-2.5"

function Rule({ title, children }: { title: string; children: ReactNode }) {
    return (
        <li className="border-t border-line py-3 text-sm first:border-t-0 first:pt-0 last:pb-0">
            <strong className="font-semibold">{title}</strong> {children}
        </li>
    )
}

// Each role against what it can do. A role's name opens it under the table
export default function Roles() {
    const { roles, includeInactive } = useLoaderData<typeof rolesLoader>()
    const submit = useSubmit()
    const openId = useMatch("/administracion/roles/:id")?.params.id
    const search = includeInactive ? "?inactivos=1" : ""
    const isOpen = (role: Role) => String(role.id) === openId

    return (
        <div className="flex flex-col gap-5">
            <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold">Qué puede hacer cada rol</h2>
                        <p className="text-sm text-ink-soft">
                            El nombre de un rol lo abre para cambiar sus permisos
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                        <Form method="get" action="/administracion/roles">
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    name="inactivos"
                                    value="1"
                                    defaultChecked={includeInactive}
                                    onChange={(event) =>
                                        submit(event.currentTarget.form, { replace: true })
                                    }
                                    className="size-4.5 accent-accent"
                                />
                                Mostrar inactivos
                            </label>
                        </Form>
                        <Link
                            to={`/administracion/roles/nuevo${search}`}
                            className="btn-primary flex h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white"
                        >
                            <PlusIcon className="size-4.5" strokeWidth={2.2} aria-hidden="true" />
                            Nuevo rol
                        </Link>
                    </div>
                </div>

                <div className="relative overflow-x-auto rounded-lg border border-line">
                    {/* Wider with each role, so a new one scrolls instead of squeezing the rest */}
                    <table
                        className="w-full table-fixed border-separate border-spacing-0 text-sm"
                        style={{ minWidth: `${14 + roles.length * 6.5}rem` }}
                    >
                        <colgroup>
                            <col className="w-36 sm:w-56 lg:w-72" />
                        </colgroup>
                        <thead className="text-[13px]">
                            <tr>
                                <th
                                    scope="col"
                                    className={`${cell} ${sticky} bg-page text-left align-bottom font-semibold text-ink-soft`}
                                >
                                    Acción
                                </th>
                                {roles.map((role) => (
                                    <th
                                        key={role.id}
                                        scope="col"
                                        className={`${cell} text-center align-bottom font-semibold ${isOpen(role) ? "bg-accent-soft" : "bg-page"}`}
                                    >
                                        {role.isAdmin ? (
                                            <span className="text-ink-soft">{role.name}</span>
                                        ) : (
                                            <Link
                                                to={`/administracion/roles/${role.id}${search}`}
                                                title={role.name}
                                                aria-current={isOpen(role) ? "true" : undefined}
                                                className="line-clamp-2 wrap-break-word text-accent underline"
                                            >
                                                {role.name}
                                            </Link>
                                        )}
                                        {!role.isActive && (
                                            <span className="block text-xs font-normal text-warning-text">
                                                Inactivo
                                            </span>
                                        )}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(({ label, note, allowed }) => (
                                <tr key={label}>
                                    <th
                                        scope="row"
                                        className={`${cell} ${sticky} bg-white text-left font-semibold`}
                                    >
                                        {label}
                                        {note && (
                                            <span className="block text-xs font-normal text-ink-soft">
                                                {note}
                                            </span>
                                        )}
                                    </th>
                                    {roles.map((role) => (
                                        <td
                                            key={role.id}
                                            className={`${cell} text-center ${isOpen(role) ? "bg-accent-soft/50" : ""}`}
                                        >
                                            {allowed(role) ? (
                                                <span role="img" aria-label="Sí">
                                                    <CheckIcon
                                                        className="mx-auto size-5 text-accent"
                                                        strokeWidth={2.6}
                                                        aria-hidden="true"
                                                    />
                                                </span>
                                            ) : (
                                                <span
                                                    role="img"
                                                    aria-label="No"
                                                    className="text-ink-soft"
                                                >
                                                    –
                                                </span>
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="bg-page">
                            <tr>
                                <th
                                    scope="row"
                                    className={`${sticky} bg-page px-3 py-2.5 text-left text-[13px] font-semibold text-ink-soft`}
                                >
                                    Usuarios activos
                                </th>
                                {roles.map((role) => (
                                    <td
                                        key={role.id}
                                        className="px-3 py-2.5 text-center font-semibold tabular-nums"
                                    >
                                        {role.userCount}
                                    </td>
                                ))}
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </section>

            <div className="flex flex-wrap items-start gap-5">
                <Outlet />
                <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-xl border border-line bg-white p-5">
                    <h2 className="text-lg font-bold">Lo que no se puede cambiar</h2>
                    <ul>
                        <Rule title="Administrador">
                            siempre puede todo y es el único que maneja usuarios, roles y bitácora.
                            Así nadie se puede dar más permisos.
                        </Rule>
                        <Rule title="Un rol con usuarios no se desactiva.">
                            Primero se les pone otro rol.
                        </Rule>
                        <Rule title="Cada persona tiene un solo rol.">
                            Si hace cosas de dos, se crea un rol que las junte.
                        </Rule>
                    </ul>
                </section>
            </div>
        </div>
    )
}

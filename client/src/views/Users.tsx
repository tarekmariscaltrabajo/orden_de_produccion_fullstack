import { useState } from "react"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { Form, Link, useActionData, useLoaderData } from "react-router"
import { useFilterForm } from "../hooks/useFilterForm"
import { rowLinkClass, useRowLink } from "../hooks/useRowLink"
import type { newUserAction } from "../actions/userActions"
import TemporarySecretCard from "../components/TemporarySecretCard"
import UserForm from "../components/UserForm"
import Pagination, { PageSizeInput } from "../components/Pagination"
import { SortableHeader, SortInputs, SortNote } from "../components/SortableHeader"
import { userSortColumns, columnOf } from "../utils/sort"
import { formatSeen } from "../utils/format"
import StatusBadge from "../components/StatusBadge"
import type { usersLoader } from "../loaders/userLoaders"
import type { SavedUser } from "../types/user"

export default function Users() {
    const { users, roles, includeInactive, search, sort } = useLoaderData<typeof usersLoader>()
    const answer = useActionData<typeof newUserAction>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(search)

    const rowLink = useRowLink()

    // A new key empties the form, only after a user is saved: an error keeps what was typed. The
    // temporary PIN stays while the list is searched or sorted, until it is dismissed
    const [formKey, setFormKey] = useState(0)
    const [lastAnswer, setLastAnswer] = useState(answer)
    const [saved, setSaved] = useState<SavedUser>()
    if (answer !== lastAnswer) {
        setLastAnswer(answer)
        if (answer?.saved) {
            setSaved(answer.saved)
            setFormKey(formKey + 1)
        }
    }

    const total = users.meta.total
    const countText = search
        ? total === 0
            ? "Nadie coincide"
            : `${total} ${total === 1 ? "usuario coincide" : "usuarios coinciden"}`
        : `${total} ${total === 1 ? "usuario" : "usuarios"}`

    return (
        <div className="flex flex-wrap items-start gap-5">
            <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                <Form
                    method="get"
                    role="search"
                    onSubmit={(event) => {
                        event.preventDefault()
                        submitFilters(event.currentTarget)
                    }}
                    className="flex flex-col gap-4"
                >
                    <SortInputs sort={sort} />
                    <PageSizeInput limit={users.meta.limit} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold">Usuarios</h2>
                            {sort ? (
                                <SortNote columns={userSortColumns} sort={sort} noun="Ordenados" />
                            ) : (
                                <p className="text-sm text-ink-soft">
                                    No se borran, se desactivan: su nombre sigue en lo que hicieron
                                </p>
                            )}
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                name="inactivos"
                                value="1"
                                defaultChecked={includeInactive}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className="size-4.5 accent-accent"
                            />
                            Mostrar inactivos
                        </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <label htmlFor="buscar" className="sr-only">
                            Buscar usuario
                        </label>
                        <div className="relative flex min-w-0 flex-[1_1_280px] items-center">
                            <MagnifyingGlassIcon
                                className="pointer-events-none absolute left-3 size-4.5 text-ink-soft"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                            <input
                                ref={searchRef}
                                id="buscar"
                                name="buscar"
                                type="search"
                                defaultValue={search}
                                maxLength={80}
                                placeholder="Buscar por usuario o nombre"
                                autoComplete="off"
                                onChange={(event) => submitWhileTyping(event.currentTarget.form!)}
                                className="h-11 w-full rounded-lg border border-line-strong bg-white pr-3 pl-10 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                            />
                        </div>
                        {/* Always shown and at a fixed width, so the search box keeps its size */}
                        <p
                            role="status"
                            className="ml-auto w-44 shrink-0 text-right text-sm text-ink-soft"
                        >
                            {countText}
                        </p>
                    </div>
                </Form>

                <div
                    aria-busy={isReloadingList}
                    className={`flex flex-col gap-4 transition-opacity ${isReloadingList ? "opacity-50" : ""}`}
                >
                    {users.data.length === 0 ? (
                        <p className="rounded-lg border border-line bg-page p-5 text-sm text-ink-soft">
                            {search
                                ? `Nadie coincide con «${search}».`
                                : "Todavía no hay usuarios."}
                        </p>
                    ) : (
                        <div className="relative overflow-x-auto rounded-lg border border-line">
                            {/* Fixed shares of the width keep the columns still, whatever the rows show */}
                            <table className="w-full min-w-130 table-fixed text-sm whitespace-nowrap">
                                <thead>
                                    <tr className="bg-page text-left text-xs text-ink-soft">
                                        <SortableHeader
                                            column={columnOf(userSortColumns, "usuario")}
                                            sort={sort}
                                            className="w-[16%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(userSortColumns, "nombre")}
                                            sort={sort}
                                            className="border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(userSortColumns, "rol")}
                                            sort={sort}
                                            className="w-[25%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(userSortColumns, "entrada")}
                                            sort={sort}
                                            className="w-[20%] border-b border-line px-3 py-2.5"
                                        />
                                        <SortableHeader
                                            column={columnOf(userSortColumns, "estado")}
                                            sort={sort}
                                            className="w-[16%] border-b border-line px-3 py-2.5"
                                        />
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.data.map((user) => {
                                        const to = `/administracion/usuarios/${user.id}/editar`
                                        return (
                                            <tr
                                                key={user.id}
                                                {...rowLink(to)}
                                                className={`border-b border-line last:border-b-0 ${rowLinkClass}`}
                                            >
                                                <td
                                                    title={user.username}
                                                    className={`truncate px-3 py-2.5 font-semibold ${
                                                        user.isActive ? "" : "text-ink-soft"
                                                    }`}
                                                >
                                                    {user.username}
                                                </td>
                                                <td className="truncate px-3 py-2.5">
                                                    <Link
                                                        to={to}
                                                        title={user.name}
                                                        className="font-semibold text-accent underline"
                                                    >
                                                        {user.name}
                                                    </Link>
                                                </td>
                                                <td className="truncate px-3 py-2.5">
                                                    <span className="rounded-full bg-neutral-bg px-2.5 py-1 text-xs font-semibold text-neutral">
                                                        {user.role.name}
                                                    </span>
                                                </td>
                                                <td className="truncate px-3 py-2.5 tabular-nums">
                                                    {user.lastLoginAt ? (
                                                        formatSeen(user.lastLoginAt)
                                                    ) : (
                                                        <span className="text-warning-text">
                                                            Nunca
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <StatusBadge isActive={user.isActive} />
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <p className="text-[13px] text-ink-soft">
                        El nombre abre al usuario para editarlo, ponerle un PIN nuevo o
                        desactivarlo.
                    </p>

                    <Pagination meta={users.meta} noun="usuarios" />
                </div>
            </div>

            <aside className="flex min-w-0 flex-[1_1_350px] flex-col gap-4 rounded-xl border border-line bg-white p-5">
                <h2 className="text-lg font-bold">Nuevo usuario</h2>
                {saved && <TemporarySecretCard saved={saved} onDone={() => setSaved(undefined)} />}
                <UserForm
                    key={formKey}
                    roles={roles}
                    errors={answer?.errors}
                    submitLabel="Guardar"
                />
                <p className="rounded-lg bg-page px-3 py-2.5 text-xs text-ink-soft">
                    Al guardar, la app muestra su PIN temporal, o su contraseña si es administrador.
                </p>
            </aside>
        </div>
    )
}

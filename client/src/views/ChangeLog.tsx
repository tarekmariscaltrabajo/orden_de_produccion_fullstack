import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { Form, useLoaderData } from "react-router"
import ChangeSentence from "../components/changeLog/ChangeSentence"
import ChangeValues from "../components/changeLog/ChangeValues"
import Pagination, { PageSizeInput } from "../components/Pagination"
import { useFilterForm } from "../hooks/useFilterForm"
import type { changeLogLoader } from "../loaders/changeLogLoader"
import { CHANGE_ENTITIES } from "../types/change"
import { entityLabels } from "../utils/changes"
import { formatDateTime, formatDay, formatNumber } from "../utils/format"
import { plantDay, plantTime } from "../utils/shift"

const fieldClass =
    "h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
const headClass = "border-b border-line px-3 py-2.5 font-semibold"
const cellClass = "px-3 py-2.5 align-top wrap-anywhere"

// 14/12 10:42, and the year only when it is not this one
function When({ iso }: { iso: string }) {
    const moment = new Date(iso)
    const day = plantDay(moment)
    const isThisYear = day.slice(0, 4) === plantDay().slice(0, 4)
    return (
        <time dateTime={iso} title={formatDateTime(iso)} className="tabular-nums">
            {formatDay(day).slice(0, isThisYear ? 5 : undefined)}{" "}
            <span className="text-ink-soft">{plantTime(moment)}</span>
        </time>
    )
}

// What each person changed, the newest first. Only to read
export default function ChangeLog() {
    const { changes, users, filters } = useLoaderData<typeof changeLogLoader>()
    const { searchRef, submitFilters, submitWhileTyping, isReloadingList } = useFilterForm(
        filters.search
    )

    const isFiltered = Boolean(
        filters.search || filters.userId || filters.entity || filters.dateFrom || filters.dateTo
    )

    const total = changes.meta.total
    const countText = isFiltered
        ? total === 0
            ? "Ningún cambio coincide"
            : `${formatNumber(total)} ${total === 1 ? "cambio coincide" : "cambios coinciden"}`
        : `${formatNumber(total)} ${total === 1 ? "cambio" : "cambios"}`

    // Empties every filter in place, so the inputs match the address. The rows per page stay
    function clearFilters(form: HTMLFormElement) {
        for (const element of Array.from(form.elements)) {
            if (
                element instanceof HTMLSelectElement ||
                (element instanceof HTMLInputElement && element.type !== "hidden")
            ) {
                element.value = ""
            }
        }
        submitFilters(form)
    }

    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
            <div>
                <h2 className="text-lg font-bold">Bitácora de cambios</h2>
                <p className="text-sm text-ink-soft">
                    Quién cambió qué y cuándo. Solo consulta: no se edita ni se borra
                </p>
            </div>

            <Form
                method="get"
                role="search"
                onSubmit={(event) => {
                    event.preventDefault()
                    submitFilters(event.currentTarget)
                }}
                className="flex flex-col gap-3"
            >
                <PageSizeInput limit={changes.meta.limit} />
                <div className="flex flex-wrap gap-3">
                    <div className="flex min-w-0 flex-[2_1_275px] flex-col gap-1.5">
                        <label htmlFor="buscar" className="text-sm font-semibold">
                            Buscar
                        </label>
                        <div className="relative flex items-center">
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
                                defaultValue={filters.search}
                                maxLength={100}
                                placeholder="Número de orden, folio o código"
                                autoComplete="off"
                                onChange={(event) => submitWhileTyping(event.currentTarget.form!)}
                                className={`${fieldClass} pl-10`}
                            />
                        </div>
                    </div>
                    <div className="flex min-w-0 flex-[1_1_130px] flex-col gap-1.5">
                        <label htmlFor="persona" className="text-sm font-semibold">
                            Persona
                        </label>
                        <select
                            id="persona"
                            name="persona"
                            defaultValue={filters.userId ?? ""}
                            onChange={(event) => submitFilters(event.currentTarget.form!)}
                            className={fieldClass}
                        >
                            <option value="">Todas</option>
                            {users.map((user) => (
                                <option key={user.id} value={user.id}>
                                    {user.name}
                                    {user.isActive ? "" : " (inactivo)"}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex min-w-0 flex-[1_1_130px] flex-col gap-1.5">
                        <label htmlFor="que" className="text-sm font-semibold">
                            Qué
                        </label>
                        <select
                            id="que"
                            name="que"
                            defaultValue={filters.entity ?? ""}
                            onChange={(event) => submitFilters(event.currentTarget.form!)}
                            className={fieldClass}
                        >
                            <option value="">Todo</option>
                            {CHANGE_ENTITIES.map((entity) => (
                                <option key={entity} value={entity}>
                                    {entityLabels[entity]}
                                </option>
                            ))}
                        </select>
                    </div>
                    <fieldset className="flex min-w-0 flex-[1_1_290px] flex-col gap-1.5">
                        <legend className="mb-1.5 text-sm font-semibold">Entre</legend>
                        <div className="flex items-center gap-2">
                            <input
                                type="date"
                                name="desde"
                                aria-label="Desde"
                                defaultValue={filters.dateFrom}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className={`${fieldClass} min-w-0`}
                            />
                            <span className="text-sm text-ink-soft">y</span>
                            <input
                                type="date"
                                name="hasta"
                                aria-label="Hasta"
                                defaultValue={filters.dateTo}
                                onChange={(event) => submitFilters(event.currentTarget.form!)}
                                className={`${fieldClass} min-w-0`}
                            />
                        </div>
                    </fieldset>
                </div>
                <div className="flex items-center justify-end gap-3">
                    {isFiltered && (
                        <button
                            type="button"
                            onClick={(event) => clearFilters(event.currentTarget.form!)}
                            className="cursor-pointer text-sm font-semibold text-accent hover:underline active:opacity-70"
                        >
                            Quitar filtros
                        </button>
                    )}
                    <p role="status" className="text-sm text-ink-soft">
                        {countText}
                    </p>
                </div>
            </Form>

            <div
                aria-busy={isReloadingList}
                className={`flex flex-col gap-4 transition-opacity ${isReloadingList ? "opacity-50" : ""}`}
            >
                {changes.data.length === 0 ? (
                    <p className="rounded-lg border border-line bg-page p-5 text-sm text-ink-soft">
                        {isFiltered
                            ? "Ningún cambio coincide con los filtros."
                            : "Todavía no hay cambios."}
                    </p>
                ) : (
                    <div className="relative overflow-x-auto rounded-lg border border-line">
                        <table className="w-full min-w-190 table-fixed text-sm">
                            <thead>
                                <tr className="bg-page text-left text-xs text-ink-soft">
                                    <th scope="col" className={`w-[14%] ${headClass}`}>
                                        Cuándo
                                    </th>
                                    <th scope="col" className={`w-[18%] ${headClass}`}>
                                        Persona
                                    </th>
                                    <th scope="col" className={`w-[34%] ${headClass}`}>
                                        Qué hizo
                                    </th>
                                    <th scope="col" className={headClass}>
                                        Cambio
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {changes.data.map((change) => (
                                    <tr
                                        key={change.id}
                                        className="border-b border-line last:border-b-0"
                                    >
                                        <td className={cellClass}>
                                            <When iso={change.createdAt} />
                                        </td>
                                        <td className={cellClass}>
                                            {change.user ? (
                                                <>
                                                    {change.user.name}
                                                    <div className="text-[13px] text-ink-soft">
                                                        {change.user.role.name}
                                                    </div>
                                                </>
                                            ) : (
                                                <span className="text-ink-soft">
                                                    Comando del servidor
                                                </span>
                                            )}
                                        </td>
                                        <td className={cellClass}>
                                            <ChangeSentence change={change} />
                                        </td>
                                        <td className={cellClass}>
                                            <ChangeValues change={change} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <Pagination meta={changes.meta} noun="cambios" />
                <p className="text-[13px] text-ink-soft">
                    De lo más nuevo a lo más viejo, con el rol que cada quien tiene hoy. Lo que se
                    hizo antes de que la app tuviera usuarios no está aquí.
                </p>
            </div>
        </section>
    )
}

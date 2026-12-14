import type { ReactNode } from "react"
import type { Change, ChangeEntity, FieldChange } from "../../types/change"
import { PART_POSITIONS } from "../../types/die"
import { positionLabels } from "../../types/partNumber"
import { fieldLabel, fieldValue, valueOf } from "../../utils/changes"
import { formatDay, formatNumber } from "../../utils/format"
import { permissionLabels } from "../../utils/permissions"
import { plantDay } from "../../utils/shift"

// What tells a new record apart. The rest of what it started with is on its own screen
const createdFields: Partial<Record<ChangeEntity, string[]>> = {
    order: ["coil", "press"],
    coil: ["material", "weightKg"],
    material: ["description"],
    supplier: ["notes"],
    part_number: ["name", "die"],
    die: ["material", "presses"],
    press: ["notes"],
    user: ["name", "role"]
}

// The old value crossed out and the new one: Piezas IZQ 180 → 200
function Difference({ field, from, to }: FieldChange) {
    return (
        <div>
            {fieldLabel(field)}{" "}
            <span className="text-ink-soft line-through">{fieldValue(field, from)}</span>
            <span className="sr-only"> cambió a </span>
            <span aria-hidden="true"> → </span>
            <strong className="font-semibold">{fieldValue(field, to)}</strong>
        </div>
    )
}

const Differences = ({ changes }: { changes: FieldChange[] }) =>
    changes.map((change) => <Difference key={change.field} {...change} />)

const Note = ({ children }: { children: ReactNode }) => (
    <div className="text-[13px] text-ink-soft">{children}</div>
)

// The fields that have a value, with it: Rollo 9190.0 · Prensa 6. A dash when none has
const listed = (changes: FieldChange[], names: string[]) =>
    names
        .filter((name) => valueOf(changes, name) !== null)
        .map((name) => `${fieldLabel(name)} ${fieldValue(name, valueOf(changes, name))}`)
        .join(" · ") || "—"

// Each side of an hour: IZQ 200 · DER 200
const sides = (changes: FieldChange[], group: "pieces" | "scrapPieces") =>
    PART_POSITIONS.map((side) => ({ side, value: valueOf(changes, `${group}.${side}`) }))
        .filter(({ value }) => value !== null)
        .map(({ side, value }) => `${positionLabels[side]} ${formatNumber(Number(value))}`)
        .join(" · ")

const hasScrap = (changes: FieldChange[]) =>
    PART_POSITIONS.some((side) => Number(valueOf(changes, `scrapPieces.${side}`)) > 0)

// What changed, with the value before and after. A new record says what tells it apart
export default function ChangeValues({ change }: { change: Change }) {
    const { entity, action, changes, createdAt } = change
    const reason = valueOf(changes, "reason")

    switch (action) {
        case "created": {
            if (entity === "role") {
                const allowed = permissionLabels.filter(
                    ({ key }) => valueOf(changes, `permissions.${key}`) === true
                )
                return allowed.map(({ label }) => label).join(" · ") || "Solo consultar"
            }
            const authorizedBy = valueOf(changes, "otherMaterialAuthorizedBy")
            return (
                <>
                    {listed(changes, createdFields[entity] ?? [])}
                    {authorizedBy && <Note>Otro material, autorizó {authorizedBy}</Note>}
                </>
            )
        }
        case "edited":
        case "hour_corrected":
        case "reactivated":
            return <Differences changes={changes} />
        case "deactivated":
            return `Motivo: ${reason ?? "sin motivo"}`
        case "closed":
            return (
                <>
                    {valueOf(changes, "steelFinished") === true
                        ? "Terminó el acero"
                        : listed(changes, ["leftoverKg"])}
                    {valueOf(changes, "tipsAndTailsKg") !== null && (
                        <Note>{listed(changes, ["tipsAndTailsKg"])}</Note>
                    )}
                </>
            )
        case "material_authorized":
            return (
                <>
                    {listed(changes, ["coil"])}
                    <Note>Motivo: {reason}</Note>
                </>
            )
        case "hour_captured":
        case "hour_deleted":
            return (
                <>
                    {/* What a deleted hour had: it is not there anymore */}
                    {action === "hour_deleted" && "Tenía "}
                    {sides(changes, "pieces")}
                    {hasScrap(changes) && <Note>Scrap {sides(changes, "scrapPieces")}</Note>}
                </>
            )
        case "exit":
        case "adjustment": {
            const day = String(valueOf(changes, "day"))
            return (
                <>
                    <Differences changes={changes.filter(({ field }) => field === "stockPieces")} />
                    <Note>
                        {reason ? `Motivo: ${reason}` : listed(changes, ["reference"])}
                        {/* The day it was, only when it was recorded another day */}
                        {day !== plantDay(new Date(createdAt)) && ` · del ${formatDay(day)}`}
                    </Note>
                </>
            )
        }
        // A PIN or a password is never written down
        case "secret_reset":
        case "secret_changed":
            return "—"
    }
}

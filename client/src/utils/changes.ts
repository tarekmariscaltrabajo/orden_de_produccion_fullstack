import type { ChangeEntity, ChangeValue, FieldChange } from "../types/change"
import { coilStatusLabels } from "../types/coil"
import { positionLabels } from "../types/partNumber"
import { formatDay, formatMeasure, formatNumber } from "./format"
import { permissionLabels } from "./permissions"
import { hourLabel } from "./shift"

// What the filter calls each thing that can change
export const entityLabels: Record<ChangeEntity, string> = {
    order: "Órdenes",
    coil: "Rollos",
    finished_product: "Producto terminado",
    material: "Materiales",
    supplier: "Proveedores",
    part_number: "Números de parte",
    die: "Troqueles",
    press: "Prensas",
    user: "Usuarios",
    role: "Roles"
}

type Field = {
    label: string
    // How its value reads. Without it, the value as it is
    format?: (value: string | number) => string
    // What it says when it is empty
    empty?: string
}

const kg = (value: string | number) => `${formatMeasure(Number(value))} kg`
const mm = (value: string | number) => `${formatMeasure(Number(value))} mm`
const pieces = (value: string | number) => formatNumber(Number(value))
const labelIn = (labels: Record<string, string>) => (value: string | number) =>
    labels[value] ?? String(value)

// Each field of the log in the plant's words
const fields: Record<string, Field> = {
    // Coils
    folio: { label: "Folio" },
    material: { label: "Material", empty: "Sin material" },
    supplier: { label: "Proveedor", empty: "Sin proveedor" },
    invoice: { label: "Factura" },
    coilNumber: { label: "Número de rollo" },
    weightKg: { label: "Peso", format: kg },
    widthMm: { label: "Ancho", format: mm },
    thicknessMm: { label: "Espesor", format: mm },
    feedMm: { label: "Avance", format: mm },
    scrapPercent: { label: "Scrap", format: (value) => `${formatMeasure(Number(value))}%` },
    notes: { label: "Observaciones", empty: "Sin observaciones" },
    status: { label: "Estado", format: labelIn(coilStatusLabels) },
    reason: { label: "Motivo" },
    // Orders and their hours
    coil: { label: "Rollo" },
    press: { label: "Prensa" },
    shift: { label: "Turno" },
    lot: { label: "Lote" },
    tipsAndTailsKg: { label: "Puntas y colas", format: kg },
    leftoverKg: { label: "Sobrante", format: kg },
    hour: { label: "Hora", format: (value) => hourLabel(Number(value)) },
    // Finished product
    stockPieces: { label: "Piezas", format: pieces },
    day: { label: "Fecha", format: (value) => formatDay(String(value)) },
    reference: { label: "Remisión o factura" },
    // Catalogs
    code: { label: "Código" },
    description: { label: "Descripción", empty: "Sin descripción" },
    name: { label: "Nombre" },
    number: { label: "Número" },
    die: { label: "Troquel", empty: "Sin troquel" },
    position: { label: "Lado", format: labelIn(positionLabels), empty: "Sin lado" },
    kind: { label: "Tipo" },
    piecesPerStroke: { label: "Piezas por golpe" },
    speedGpm: { label: "Velocidad", format: (value) => `${value} golpes/min` },
    presses: { label: "Prensas", empty: "Sin prensas" },
    // Every catalog, users and roles
    isActive: { label: "Estado" },
    username: { label: "Usuario" },
    role: { label: "Rol" }
}

// A field of the log. The hours have one for each side, as pieces.left, and the roles one for
// each permission, as permissions.capture_hours
function fieldOf(name: string): Field {
    const [group, key] = name.split(".")
    if (group === "pieces" || group === "scrapPieces") {
        const side = labelIn(positionLabels)(key)
        return { label: `${group === "pieces" ? "Piezas" : "Scrap"} ${side}`, format: pieces }
    }
    if (group === "permissions") {
        return { label: permissionLabels.find((each) => each.key === key)?.label ?? key }
    }
    return fields[name] ?? { label: name }
}

export const fieldLabel = (name: string) => fieldOf(name).label

export function fieldValue(name: string, value: ChangeValue) {
    if (typeof value === "boolean") {
        if (name === "isActive") return value ? "Activo" : "Inactivo"
        return value ? "Sí" : "No"
    }
    const { format, empty = "Vacío" } = fieldOf(name)
    if (value === null || value === "") return empty
    return format ? format(value) : String(value)
}

// The value a field was left with, or the one it had if it was deleted. Null without one
export function valueOf(changes: FieldChange[], name: string): ChangeValue {
    const change = changes.find(({ field }) => field === name)
    return change ? (change.to ?? change.from) : null
}

export type SortDirection = "asc" | "desc"

// What a column holds decides its first click: text A to Z, numbers low to high, dates newest
// first. A status goes in its own order
type SortKind = "text" | "number" | "date" | "status"

export type SortColumn = {
    // Its name in the address (?ordenar=meta) and in the API (sort=goal)
    param: string
    api: string
    label: string
    kind: SortKind
    // How a status reads each way, like "activos primero"
    words?: [asc: string, desc: string]
    // What the column counts, when its title does not say it all
    note?: string
}

// A list sorted by one of its columns, as the address says
export type ListSort = { by: string; api: string; direction: SortDirection }

const kindWords: Record<SortKind, [string, string]> = {
    text: ["de la A a la Z", "de la Z a la A"],
    number: ["de menor a mayor", "de mayor a menor"],
    date: ["de la más vieja a la más reciente", "de la más reciente a la más vieja"],
    status: ["en su orden", "en orden inverso"]
}

const firstDirection = (column: SortColumn): SortDirection =>
    column.kind === "date" ? "desc" : "asc"

// How a column sorts one way, in words
export function sortWords(column: SortColumn, direction: SortDirection) {
    const words = column.words ?? kindWords[column.kind]
    return words[direction === "asc" ? 0 : 1]
}

// The sort in the address, or none. A column the list does not have, or another direction, is
// left out, so a hand-edited address shows the list in its usual order
export function readSort(url: URL, columns: readonly SortColumn[]): ListSort | undefined {
    const column = columns.find((each) => each.param === url.searchParams.get("ordenar"))
    if (!column) return undefined
    const direction = url.searchParams.get("sentido")
    return {
        by: column.param,
        api: column.api,
        direction: direction === "asc" || direction === "desc" ? direction : firstDirection(column)
    }
}

// What the API takes for it
export const sortQuery = (sort: ListSort | undefined) =>
    sort ? { sort: sort.api, direction: sort.direction } : {}

// Puts the sort in some address parameters, as a page link needs it
export function withSort(params: URLSearchParams, sort: ListSort | undefined) {
    if (sort) {
        params.set("ordenar", sort.by)
        params.set("sentido", sort.direction)
    }
    return params
}

// Where a click on a column takes the list: its first way, then the other, then back to the
// usual order. The filters stay; the page goes back to the first
export function nextSortSearch(search: string, column: SortColumn, sort: ListSort | undefined) {
    const params = new URLSearchParams(search)
    params.delete("pagina")
    params.delete("ordenar")
    params.delete("sentido")
    const first = firstDirection(column)
    if (sort?.by !== column.param) {
        withSort(params, { by: column.param, api: column.api, direction: first })
    } else if (sort.direction === first) {
        withSort(params, { ...sort, direction: first === "asc" ? "desc" : "asc" })
    }
    const query = params.toString()
    return query ? `?${query}` : "?"
}

// One of a list's columns, by its name in the address
export function columnOf(columns: readonly SortColumn[], param: string) {
    const column = columns.find((each) => each.param === param)
    if (!column) throw new Error(`The list has no column ${param}`)
    return column
}

// The columns of each list that sort, by their name in the address

export const orderSortColumns: SortColumn[] = [
    { param: "orden", api: "number", label: "Orden", kind: "number" },
    { param: "fecha", api: "date", label: "Fecha", kind: "date" },
    { param: "lote", api: "lot", label: "Lote", kind: "text" },
    { param: "rollo", api: "coil", label: "Rollo", kind: "number" },
    { param: "troquel", api: "die", label: "Troquel", kind: "text" },
    { param: "prensa", api: "press", label: "Prensa · turno", kind: "number" },
    { param: "meta", api: "goal", label: "Piezas meta", kind: "number" },
    {
        param: "estado",
        api: "status",
        label: "Estado",
        kind: "status",
        words: ["abiertas primero", "abiertas al final"]
    }
]

export const coilSortColumns: SortColumn[] = [
    { param: "folio", api: "folio", label: "Folio", kind: "number" },
    { param: "material", api: "material", label: "Material", kind: "text" },
    { param: "factura", api: "invoice", label: "Factura", kind: "text" },
    { param: "rollo", api: "coilNumber", label: "Número de rollo", kind: "text" },
    { param: "peso", api: "weight", label: "Peso (kg)", kind: "number" },
    // The coils on a press come first either way, and the inactive ones last
    {
        param: "disponible",
        api: "available",
        label: "Disponible (kg)",
        kind: "number",
        words: [
            "en prensa primero, luego de menor a mayor",
            "en prensa primero, luego de mayor a menor"
        ]
    },
    { param: "gross", api: "grossWeight", label: "Gross weight", kind: "number" },
    { param: "ordenes", api: "orders", label: "Órdenes", kind: "number" },
    {
        param: "estado",
        api: "status",
        label: "Estado",
        kind: "status",
        words: ["disponibles primero", "dados de baja primero"]
    }
]

export const finishedProductSortColumns: SortColumn[] = [
    { param: "codigo", api: "code", label: "Número de parte", kind: "text" },
    { param: "troquel", api: "die", label: "Troquel", kind: "text" },
    { param: "existencia", api: "stock", label: "Existencia", kind: "number" },
    { param: "abiertas", api: "openPieces", label: "En órdenes abiertas", kind: "number" },
    { param: "movimiento", api: "lastMovement", label: "Último movimiento", kind: "date" }
]

const catalogStatus: SortColumn = {
    param: "estado",
    api: "status",
    label: "Estado",
    kind: "status",
    words: ["activos primero", "inactivos primero"]
}

export const materialSortColumns: SortColumn[] = [
    { param: "codigo", api: "code", label: "Código", kind: "text" },
    { param: "descripcion", api: "description", label: "Descripción", kind: "text" },
    {
        param: "rollos",
        api: "coils",
        label: "Rollos",
        kind: "number",
        note: "Rollos en uso: todos menos los dados de baja"
    },
    { param: "troquel", api: "die", label: "Troquel", kind: "text" },
    catalogStatus
]

export const supplierSortColumns: SortColumn[] = [
    { param: "nombre", api: "name", label: "Nombre", kind: "text" },
    { param: "notas", api: "notes", label: "Notas", kind: "text" },
    {
        param: "rollos",
        api: "coils",
        label: "Rollos",
        kind: "number",
        note: "Rollos en uso: todos menos los dados de baja"
    },
    catalogStatus
]

export const partNumberSortColumns: SortColumn[] = [
    { param: "codigo", api: "code", label: "Código", kind: "text" },
    { param: "nombre", api: "name", label: "Nombre", kind: "text" },
    { param: "troquel", api: "die", label: "Troquel", kind: "text" },
    { param: "existencia", api: "stock", label: "Existencia", kind: "number" },
    catalogStatus
]

export const userSortColumns: SortColumn[] = [
    { param: "usuario", api: "username", label: "Usuario", kind: "text" },
    { param: "nombre", api: "name", label: "Nombre", kind: "text" },
    { param: "rol", api: "role", label: "Rol", kind: "text" },
    { param: "entrada", api: "lastLogin", label: "Última entrada", kind: "date" },
    catalogStatus
]

export const dieSortColumns: SortColumn[] = [
    { param: "nombre", api: "name", label: "Nombre", kind: "text" },
    {
        param: "tipo",
        api: "type",
        label: "Tipo",
        kind: "status",
        words: ["LR primero, luego C1, C2, C4", "C4 primero, LR al final"]
    },
    { param: "material", api: "material", label: "Material", kind: "text" },
    catalogStatus
]

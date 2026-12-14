import { OrderItem, Sequelize } from "sequelize"

export const SORT_DIRECTIONS = ["asc", "desc"] as const
export type SortDirection = (typeof SORT_DIRECTIONS)[number]

// What a column of a list orders by: one or more expressions, the first one deciding
type SortKey = ReturnType<typeof Sequelize.literal> | ReturnType<typeof Sequelize.fn>
// A group that goes first whichever way the column is sorted, lowest group first
type GroupKey = { group: SortKey }
export type SortColumns = Record<string, (SortKey | GroupKey)[]>

export const groupFirst = (group: SortKey): GroupKey => ({ group })

// The order a list asks for by one of its columns, or its usual order. Empty values go last
// either way, and ties keep the usual order
export function sortOrder(
    columns: SortColumns,
    usual: OrderItem[],
    sort: string | undefined,
    direction: SortDirection = "asc"
): OrderItem[] {
    const keys = sort ? columns[sort] : undefined
    if (!keys) return usual
    const way = direction === "desc" ? "DESC NULLS LAST" : "ASC NULLS LAST"
    return [
        ...keys.map((key) =>
            "group" in key ? ([key.group, "ASC"] as OrderItem) : ([key, way] as OrderItem)
        ),
        ...usual
    ]
}

// A column's name quoted for SQL: coil.folio is "coil"."folio"
const quoted = (name: string) =>
    name
        .split(".")
        .map((part) => `"${part}"`)
        .join(".")

// A column as it is
export const column = (name: string) => Sequelize.literal(quoted(name))

// Text without minding capitals
export const text = (name: string) => Sequelize.fn("lower", column(name))

// A status in its logical order, as its list declares it, not by the alphabet
export const rank = (name: string, values: readonly string[]) =>
    Sequelize.literal(
        `array_position(ARRAY[${values.map((value) => `'${value}'`).join(", ")}]::text[], ${quoted(name)}::text)`
    )

// Active first: what "Estado" means in a catalog
export const activeFirst = (name: string) => Sequelize.literal(`NOT ${quoted(name)}`)

import type { ListSort } from "../utils/sort"
import {
    array,
    boolean,
    nullable,
    number,
    object,
    picklist,
    string,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."
import { DIE_KINDS, PART_POSITIONS } from "./die"
import { PersonSchema } from "./user"

export const MOVEMENT_KINDS = ["production", "adjustment", "exit"] as const
export type MovementKind = (typeof MOVEMENT_KINDS)[number]

export const movementKindLabels: Record<MovementKind, string> = {
    production: "Producción",
    adjustment: "Ajuste",
    exit: "Salida"
}

// A movement of finished product: positive in, negative out. stockAfter is the stock it left,
// in the detail and in the answer of a new movement
const MovementSchema = object({
    id: number(),
    kind: picklist(MOVEMENT_KINDS),
    quantity: number(),
    day: string(),
    reference: nullable(string()),
    reason: nullable(string()),
    order: nullable(object({ id: number(), number: number(), subfolio: string() })),
    createdAt: string()
})

const DieOfPartSchema = nullable(
    object({
        id: number(),
        name: string(),
        kind: picklist(DIE_KINDS),
        piecesPerStroke: number(),
        isActive: boolean()
    })
)

export const FinishedProductListItemSchema = object({
    id: number(),
    code: string(),
    name: string(),
    position: nullable(picklist(PART_POSITIONS)),
    isActive: boolean(),
    die: DieOfPartSchema,
    stockPieces: number(),
    openPieces: number(),
    lastMovement: nullable(MovementSchema)
})

export type FinishedProductListItem = InferOutput<typeof FinishedProductListItemSchema>

export const FinishedProductsResponseSchema = object({
    data: array(FinishedProductListItemSchema),
    meta: PaginationSchema
})

export const FinishedProductDetailSchema = object({
    id: number(),
    code: string(),
    name: string(),
    position: nullable(picklist(PART_POSITIONS)),
    isActive: boolean(),
    die: DieOfPartSchema,
    stockPieces: number(),
    totals: object({ production: number(), exits: number(), adjustments: number() }),
    openOrders: array(object({ id: number(), number: number(), pieces: number() })),
    // By: who recorded it or, for production, who closed the order
    movements: array(object({ ...MovementSchema.entries, by: PersonSchema, stockAfter: number() }))
})

export type FinishedProductDetail = InferOutput<typeof FinishedProductDetailSchema>
export type Movement = FinishedProductDetail["movements"][number]

export const FinishedProductResponseSchema = object({ data: FinishedProductDetailSchema })

// The list's filters, as they live in the address
export type FinishedProductFilters = {
    page: number
    limit?: number
    search: string
    stock?: "with" | "without"
    includeInactive: boolean
    sort?: ListSort
}

// More than a plant moves in one movement: the same limit as the server
export const MAX_MOVEMENT_PIECES = 10_000_000

// What an exit or an adjustment sends
export type ExitInput = { quantity: number; day: string; reference: string }
export type AdjustmentInput = { quantity: number; day: string; reason: string }

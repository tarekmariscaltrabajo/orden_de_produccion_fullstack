import {
    array,
    boolean,
    nullable,
    number,
    object,
    optional,
    picklist,
    string,
    union,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."
import { RoleSchema } from "./user"

// What can be changed, as the server names it and in the order of the filter. An hour goes with
// its order, and a movement with its part number's finished product
export const CHANGE_ENTITIES = [
    "order",
    "coil",
    "finished_product",
    "material",
    "supplier",
    "part_number",
    "die",
    "press",
    "user",
    "role"
] as const

export type ChangeEntity = (typeof CHANGE_ENTITIES)[number]

const CHANGE_ACTIONS = [
    "created",
    "edited",
    "deactivated",
    "reactivated",
    "closed",
    "material_authorized",
    "hour_captured",
    "hour_corrected",
    "hour_deleted",
    "exit",
    "adjustment",
    "secret_reset",
    "secret_changed"
] as const

const ValueSchema = nullable(union([string(), number(), boolean()]))
export type ChangeValue = InferOutput<typeof ValueSchema>

const FieldChangeSchema = object({ field: string(), from: ValueSchema, to: ValueSchema })
export type FieldChange = InferOutput<typeof FieldChangeSchema>

// One thing somebody did. The role is the one they have today; without a user, it was the
// command for administrators, run on the server. The label is what the plant called the
// record then
const ChangeSchema = object({
    id: number(),
    user: nullable(object({ id: number(), name: string(), role: RoleSchema })),
    entity: picklist(CHANGE_ENTITIES),
    entityId: number(),
    label: string(),
    action: picklist(CHANGE_ACTIONS),
    changes: array(FieldChangeSchema),
    detail: nullable(object({ hour: optional(number()) })),
    createdAt: string()
})

export type Change = InferOutput<typeof ChangeSchema>

export const ChangesResponseSchema = object({ data: array(ChangeSchema), meta: PaginationSchema })

// The list's filters, as they live in the address. "" is no filter
export type ChangeFilters = {
    page: number
    limit: number
    search: string
    userId?: number
    entity?: ChangeEntity
    dateFrom: string
    dateTo: string
}

import {
    array,
    boolean,
    literal,
    nullable,
    number,
    object,
    picklist,
    string,
    variant,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."
import { COIL_STATUSES } from "./coil"
import { ORDER_STATUSES } from "./order"
import { CoilSupplierSchema } from "./supplier"

// An order as a chain links it
const TraceOrderSchema = object({
    id: number(),
    number: number(),
    subfolio: string(),
    lot: string(),
    status: picklist(ORDER_STATUSES),
    pressNumber: number()
})

export type TraceOrder = InferOutput<typeof TraceOrderSchema>

const MaterialSchema = object({ id: number(), code: string() })

// One thing the search matched: a number can be several at once, as a folio and an order
export const TraceMatchSchema = variant("kind", [
    object({
        kind: literal("coil"),
        coil: object({
            id: number(),
            folio: number(),
            status: picklist(COIL_STATUSES),
            material: MaterialSchema
        })
    }),
    object({ kind: literal("subfolio"), order: TraceOrderSchema }),
    object({ kind: literal("order"), order: TraceOrderSchema }),
    object({ kind: literal("lot"), order: TraceOrderSchema }),
    object({
        kind: literal("invoice"),
        invoice: string(),
        supplier: nullable(CoilSupplierSchema),
        coilCount: number()
    }),
    object({
        kind: literal("partNumber"),
        partNumber: object({ id: number(), code: string(), name: string(), isActive: boolean() })
    })
])

export type TraceMatch = InferOutput<typeof TraceMatchSchema>

export const TraceSearchResponseSchema = object({ data: array(TraceMatchSchema) })

// The coil's side of a chain: its supplier and invoice, with how many coils came on it
const TraceCoilSchema = object({
    id: number(),
    folio: number(),
    coilNumber: string(),
    weightKg: number(),
    status: picklist(COIL_STATUSES),
    invoice: string(),
    invoiceCoilCount: number(),
    material: MaterialSchema,
    supplier: nullable(CoilSupplierSchema)
})

export type TraceCoil = InferOutput<typeof TraceCoilSchema>

const PartNumberSchema = object({ id: number(), code: string(), name: string() })

// What a part number of an order gave, and what entered the stock when it closed: null while
// the order is open, and for a deactivated one
const PieceCountsSchema = object({
    id: number(),
    position: picklist(["left", "right", "center"]),
    goalPieces: number(),
    pieces: number(),
    scrapPieces: number(),
    enteredPieces: nullable(number()),
    enteredDay: nullable(string())
})

const TracePartSchema = object({ ...PieceCountsSchema.entries, partNumber: PartNumberSchema })

export type TracePart = InferOutput<typeof TracePartSchema>

const TraceCoilOrderSchema = object({
    ...TraceOrderSchema.entries,
    inactiveReason: nullable(string()),
    startWeightKg: number(),
    orderDate: string(),
    closedAt: nullable(string()),
    parts: array(TracePartSchema)
})

export type TraceCoilOrder = InferOutput<typeof TraceCoilOrderSchema>

export const OrderTraceResponseSchema = object({
    data: object({
        coil: TraceCoilSchema,
        order: object({
            ...TraceOrderSchema.entries,
            shift: number(),
            orderDate: string(),
            closedAt: nullable(string()),
            startWeightKg: number(),
            inactiveReason: nullable(string()),
            die: object({ id: number(), name: string() })
        }),
        parts: array(TracePartSchema),
        coilOrders: array(TraceCoilOrderSchema)
    })
})

export type OrderTrace = InferOutput<typeof OrderTraceResponseSchema>["data"]

export const CoilTraceResponseSchema = object({
    data: object({ coil: TraceCoilSchema, orders: array(TraceCoilOrderSchema) })
})

export const PartNumberTraceResponseSchema = object({
    data: object({
        partNumber: PartNumberSchema,
        orders: array(
            object({
                ...PieceCountsSchema.entries,
                order: object({
                    ...TraceOrderSchema.entries,
                    closedAt: nullable(string()),
                    coil: object({ id: number(), folio: number() })
                })
            })
        )
    }),
    meta: PaginationSchema
})

export type PartNumberTrace = InferOutput<typeof PartNumberTraceResponseSchema>

export const InvoiceTraceResponseSchema = object({
    data: array(
        object({
            id: number(),
            folio: number(),
            invoice: string(),
            coilNumber: string(),
            weightKg: number(),
            status: picklist(COIL_STATUSES),
            orderCount: number(),
            material: MaterialSchema,
            supplier: nullable(CoilSupplierSchema)
        })
    )
})

export type InvoiceCoil = InferOutput<typeof InvoiceTraceResponseSchema>["data"][number]

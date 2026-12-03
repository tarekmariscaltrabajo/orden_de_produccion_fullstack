import {
    array,
    boolean,
    integer,
    maxValue,
    minValue,
    nonEmpty,
    nullable,
    number,
    object,
    optional,
    picklist,
    pipe,
    record,
    string,
    transform,
    trim,
    unknown,
    type InferOutput
} from "valibot"
import { PaginationSchema } from "."
import { CoilSchema, COIL_STATUSES, readNumber } from "./coil"
import { DIE_KINDS, PART_POSITIONS } from "./die"

export const ORDER_STATUSES = ["open", "closed", "inactive"] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const orderStatusLabels: Record<OrderStatus, string> = {
    open: "Abierta",
    closed: "Cerrada",
    inactive: "Dada de baja"
}

export const SHIFTS = [1, 2] as const
export type Shift = (typeof SHIFTS)[number]

const OrderPartNumberSchema = object({
    id: number(),
    code: string(),
    name: string()
})

const OrderCoilSchema = object({
    id: number(),
    folio: number(),
    status: picklist(COIL_STATUSES),
    material: object({ id: number(), code: string() })
})

const OrderDieSchema = object({
    id: number(),
    name: string(),
    kind: picklist(DIE_KINDS),
    piecesPerStroke: number()
})

const OrderPressSchema = object({ id: number(), number: number() })

// A part number the order makes, with its goal
export const OrderPartSchema = object({
    partNumberId: number(),
    position: picklist(PART_POSITIONS),
    piecesPerStroke: number(),
    goalPieces: number(),
    partNumber: OrderPartNumberSchema
})

export type OrderPart = InferOutput<typeof OrderPartSchema>

// What a new order takes, as the server computes it before saving
export const OrderPlanSchema = object({
    orderDate: string(),
    lot: string(),
    shift: number(),
    coilSequence: number(),
    subfolio: string(),
    startWeightKg: number(),
    grossWeightKg: number(),
    scrapPercent: number(),
    strokes: number(),
    coil: OrderCoilSchema,
    die: OrderDieSchema,
    press: OrderPressSchema,
    parts: array(OrderPartSchema)
})

export type OrderPlan = InferOutput<typeof OrderPlanSchema>

export const OrderPlanResponseSchema = object({ data: OrderPlanSchema })

// A saved order, as far as the new order screen needs it
export const OrderSchema = object({
    id: number(),
    number: number(),
    status: picklist(ORDER_STATUSES),
    lot: string(),
    subfolio: string()
})

export type Order = InferOutput<typeof OrderSchema>

export const OrderResponseSchema = object({ data: OrderSchema })

// An order as the list shows it: its coil, die, press and the goal of each part number
export const OrderListItemSchema = object({
    id: number(),
    number: number(),
    status: picklist(ORDER_STATUSES),
    inactiveReason: nullable(string()),
    orderDate: string(),
    lot: string(),
    shift: number(),
    subfolio: string(),
    coil: object({ folio: number(), material: object({ code: string() }) }),
    die: object({ name: string() }),
    press: object({ number: number() }),
    parts: array(
        object({
            id: number(),
            position: picklist(PART_POSITIONS),
            goalPieces: number(),
            partNumber: object({ code: string() })
        })
    )
})

export type OrderListItem = InferOutput<typeof OrderListItemSchema>

// An order with everything it was created with, for its detail
export const OrderDetailSchema = object({
    id: number(),
    number: number(),
    status: picklist(ORDER_STATUSES),
    inactiveReason: nullable(string()),
    orderDate: string(),
    lot: string(),
    shift: number(),
    coilSequence: number(),
    subfolio: string(),
    startWeightKg: number(),
    grossWeightKg: number(),
    scrapPercent: number(),
    strokes: number(),
    createdAt: string(),
    // The last change. An inactive order cannot change any more: for it, when it was taken out
    updatedAt: string(),
    coil: object({
        id: number(),
        folio: number(),
        status: picklist(COIL_STATUSES),
        material: object({ code: string() })
    }),
    die: object({
        id: number(),
        name: string(),
        kind: picklist(DIE_KINDS),
        piecesPerStroke: number()
    }),
    press: object({ id: number(), number: number() }),
    hours: array(
        object({
            id: number(),
            hour: number(),
            shift: number(),
            parts: array(
                object({
                    id: number(),
                    orderPartId: number(),
                    pieces: number(),
                    scrapPieces: number()
                })
            )
        })
    ),
    parts: array(
        object({
            id: number(),
            position: picklist(PART_POSITIONS),
            piecesPerStroke: number(),
            goalPieces: number(),
            partNumber: object({ id: number(), code: string(), name: string() })
        })
    )
})

export type OrderDetail = InferOutput<typeof OrderDetailSchema>
export type OrderHour = OrderDetail["hours"][number]

// An hour of one press gives far less: the same limit as the server
export const MAX_PIECES_PER_HOUR = 1_000_000

// What an hour sends: the hour, the shift and, for each part number of the order, its pieces
// and scrap
export type OrderHourInput = {
    hour: number
    shift: Shift
    parts: { orderPartId: number; pieces: number; scrapPieces: number }[]
}

export const OrderDetailResponseSchema = object({ data: OrderDetailSchema })

export const OrdersResponseSchema = object({
    data: array(OrderListItemSchema),
    meta: PaginationSchema
})

// Why a coil cannot go in a new order, with the open order or the die it ran on
export const CoilProblemSchema = object({
    msg: string(),
    details: optional(record(string(), unknown()))
})

export type CoilProblem = InferOutput<typeof CoilProblemSchema>

export const CoilForOrderSchema = object({
    coil: CoilSchema,
    usable: boolean(),
    problem: nullable(CoilProblemSchema),
    coilSequence: number(),
    subfolio: string(),
    startWeightKg: number(),
    strokes: number()
})

export type CoilForOrder = InferOutput<typeof CoilForOrderSchema>

export const CoilForOrderResponseSchema = object({ data: CoilForOrderSchema })

// A coil the folio field suggests: one a new order can take
export const CoilOptionSchema = object({
    id: number(),
    folio: number(),
    status: picklist(COIL_STATUSES),
    startWeightKg: number(),
    material: object({ id: number(), code: string() })
})

export type CoilOption = InferOutput<typeof CoilOptionSchema>

export const CoilOptionsResponseSchema = object({ data: array(CoilOptionSchema) })

const id = (message: string) =>
    pipe(string(), nonEmpty(message), transform(Number), integer(message), minValue(1, message))

// The number and the folio, typed as text: whole numbers from 1
const wholeNumber = (label: string) =>
    pipe(
        string(),
        trim(),
        nonEmpty(`Escribe ${label}.`),
        transform(readNumber),
        number(`${capitalize(label)} debe ser un número entero.`),
        integer(`${capitalize(label)} debe ser un número entero.`),
        minValue(1, `${capitalize(label)} debe ser mayor que 0.`),
        maxValue(2147483647, `${capitalize(label)} es demasiado grande.`)
    )

function capitalize(text: string) {
    const [first, ...rest] = text
    return first.toUpperCase() + rest.join("")
}

// What the new order form sends. The same rules as the server
export const NewOrderFormSchema = object({
    number: wholeNumber("el número de orden"),
    dieId: id("Elige el troquel."),
    pressId: pipe(optional(string(), ""), nonEmpty("Elige la prensa."), transform(Number)),
    shift: pipe(
        optional(string(), ""),
        nonEmpty("Elige el turno."),
        transform(Number),
        picklist(SHIFTS, "Elige el turno.")
    ),
    coilFolio: wholeNumber("el folio del rollo")
})

export type NewOrderInput = InferOutput<typeof NewOrderFormSchema>
export type OrderPlanInput = Omit<NewOrderInput, "number">

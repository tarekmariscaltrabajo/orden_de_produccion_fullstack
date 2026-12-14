import {
    array,
    boolean,
    custom,
    integer,
    maxLength,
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
import type { ApiErrorCode } from "../utils/apiError"
import { normalUsername } from "./user"
import { PaginationSchema } from "."
import { CoilSchema, COIL_STATUSES, readFolio } from "./coil"
import { DIE_KINDS, PART_POSITIONS } from "./die"
import { PersonSchema } from "./user"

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

// A coil of another material than the die's: what each is, and the die the coil's material is
// for. Then someone in the plant authorizes it
export const OtherMaterialSchema = object({
    dieMaterial: object({ id: number(), code: string() }),
    coilMaterial: object({ id: number(), code: string() }),
    coilMaterialDie: nullable(object({ id: number(), name: string() }))
})

export type OtherMaterial = InferOutput<typeof OtherMaterialSchema>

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
    otherMaterial: nullable(OtherMaterialSchema),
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
    // What its hours used: the strokes and the steel they took (strokes × gross weight)
    strokesUsed: number(),
    steelUsedKg: number(),
    // The closing: null while open. Tips and tails may be missing, as the paper often leaves
    // them blank; the leftover is there only when the steel did not run out
    tipsAndTailsKg: nullable(number()),
    steelFinished: nullable(boolean()),
    leftoverKg: nullable(number()),
    closedAt: nullable(string()),
    // Who authorized a coil of another material than the die's, and why. Null otherwise
    otherMaterialAuthorizedBy: nullable(string()),
    otherMaterialReason: nullable(string()),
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
        piecesPerStroke: number(),
        material: nullable(object({ id: number(), code: string() }))
    }),
    press: object({ id: number(), number: number() }),
    people: object({
        createdBy: PersonSchema,
        closedBy: PersonSchema,
        deactivatedBy: PersonSchema,
        // Who captured the last hour
        lastHourBy: PersonSchema
    }),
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

// What a part number of the order has given so far, hour after hour
export function partTotals(hours: OrderHour[], orderPartId: number) {
    let pieces = 0
    let scrap = 0
    for (const hour of hours) {
        const given = hour.parts.find((hourPart) => hourPart.orderPartId === orderPartId)
        pieces += given?.pieces ?? 0
        scrap += given?.scrapPieces ?? 0
    }
    return { pieces, scrap }
}

// What closing an order sends: tips and tails if they were weighed, whether the steel ran out
// and, if not, the leftover weighed
export type CloseOrderInput = {
    tipsAndTailsKg: number | null
    steelFinished: boolean
    leftoverKg?: number
}

// The leftover weighed and the expected one may differ by up to this share of the start weight
// before the closing warns; it never stops it
export const LEFTOVER_TOLERANCE = 0.03

// The heaviest coil the plant takes, in kg: the same limit as the server
export const MAX_COIL_KG = 50_000

// The leftover the order's hours say the coil should have: what it started with, less the
// steel its strokes took and the tips and tails. Below 0 when the hours used more than it had
export function expectedLeftoverKg(order: OrderDetail, tipsAndTailsKg: number | null) {
    return Math.round((order.startWeightKg - order.steelUsedKg - (tipsAndTailsKg ?? 0)) * 100) / 100
}

export const OrderDetailResponseSchema = object({ data: OrderDetailSchema })

export const OrdersResponseSchema = object({
    data: array(OrderListItemSchema),
    meta: PaginationSchema
})

// Why a coil cannot go in a new order, with the open order or the die it ran on
export const CoilProblemSchema = object({
    code: custom<ApiErrorCode>((code) => typeof code === "string"),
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
    strokes: number(),
    // Null when the coil is of the die's material, or no authorization is needed
    otherMaterial: nullable(OtherMaterialSchema)
})

export type CoilForOrder = InferOutput<typeof CoilForOrderSchema>

export const CoilForOrderResponseSchema = object({ data: CoilForOrderSchema })

// A coil the folio field suggests: one a new order can take
export const CoilOptionSchema = object({
    id: number(),
    folio: number(),
    status: picklist(COIL_STATUSES),
    startWeightKg: number(),
    material: object({ id: number(), code: string() }),
    // With a die: of another material than its, so it needs an authorization
    otherMaterial: boolean()
})

export type CoilOption = InferOutput<typeof CoilOptionSchema>

export const CoilOptionsResponseSchema = object({ data: array(CoilOptionSchema) })

// The order that already has a number, for the number field while it is typed
export const TakenNumberSchema = object({
    id: number(),
    number: number(),
    status: picklist(ORDER_STATUSES),
    subfolio: string(),
    pressNumber: number()
})

export type TakenNumber = InferOutput<typeof TakenNumberSchema>

export const OrderNumberCheckResponseSchema = object({
    data: object({ number: number(), order: nullable(TakenNumberSchema) })
})

const id = (message: string) =>
    pipe(string(), nonEmpty(message), transform(Number), integer(message), minValue(1, message))

// The number and the folio, typed as text: whole numbers from 1
const wholeNumber = (label: string) =>
    pipe(
        string(),
        trim(),
        nonEmpty(`Escribe ${label}.`),
        transform(readFolio),
        number(`${capitalize(label)} debe ser un número entero, sin comas.`),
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
    coilFolio: wholeNumber("el folio del rollo"),
    // Only asked with a coil of another material than the die's: the action checks them then
    authorizerUsername: pipe(
        optional(string(), ""),
        transform(normalUsername),
        maxLength(100, "Ese usuario es demasiado largo.")
    ),
    authorizerSecret: optional(string(), ""),
    otherMaterialReason: pipe(
        optional(string(), ""),
        trim(),
        maxLength(255, "El motivo puede tener hasta 255 caracteres.")
    )
})

export type NewOrderInput = InferOutput<typeof NewOrderFormSchema>

// Why a coil of another material is used, and who lets it when the one who creates the order
// cannot: without them, it is the creator's own authorization
export type OrderAuthorization = Pick<NewOrderInput, "otherMaterialReason"> &
    Partial<Pick<NewOrderInput, "authorizerUsername" | "authorizerSecret">>

export type OrderPlanInput = Omit<NewOrderInput, "number" | keyof OrderAuthorization>

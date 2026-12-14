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
import { COIL_STATUSES, CoilListItemSchema } from "./coil"
import { DIE_KINDS, PART_POSITIONS } from "./die"
import { ORDER_STATUSES } from "./order"
import { PersonSchema } from "./user"

// One order of the coil. A deactivated one used no steel: its steel fields are null. The
// difference is there once it closed: start − steel used − tips and tails − leftover
const ConsumptionSchema = object({
    id: number(),
    number: number(),
    subfolio: string(),
    coilSequence: number(),
    lot: string(),
    shift: number(),
    pressNumber: number(),
    status: picklist(ORDER_STATUSES),
    startWeightKg: number(),
    strokesUsed: nullable(number()),
    steelUsedKg: nullable(number()),
    tipsAndTailsKg: nullable(number()),
    steelFinished: nullable(boolean()),
    leftoverKg: nullable(number()),
    differenceKg: nullable(number()),
    inactiveReason: nullable(string()),
    createdAt: string(),
    closedAt: nullable(string())
})

// What the coil's next order would start with, and give with the die of its orders. Before
// its first order, the die of its material, if one has it
const NextOrderSchema = object({
    subfolio: string(),
    startWeightKg: number(),
    strokes: number(),
    die: nullable(
        object({
            id: number(),
            name: string(),
            kind: picklist(DIE_KINDS),
            piecesPerStroke: number()
        })
    ),
    // Where the die comes from: the coil's orders, or its material before the first one
    dieFrom: nullable(picklist(["orders", "material"])),
    parts: array(
        object({
            position: picklist(PART_POSITIONS),
            piecesPerStroke: number(),
            goalPieces: number(),
            partNumber: object({ id: number(), code: string(), name: string() })
        })
    )
})

const OrderOfEventSchema = object({ id: number(), number: number(), subfolio: string() })
const coilStatus = picklist(COIL_STATUSES)
// When it happened, and who did it
const happened = { at: string(), by: PersonSchema }

// One line of the coil's log, by its kind
const LogEventSchema = variant("event", [
    object({ event: literal("registered"), ...happened, weightKg: number() }),
    object({
        event: literal("orderCreated"),
        ...happened,
        order: OrderOfEventSchema,
        startWeightKg: number(),
        // A coil of another material than the die's: who authorized it, and why
        otherMaterial: nullable(
            object({ dieName: string(), authorizedBy: string(), reason: string() })
        ),
        coilStatus
    }),
    object({
        event: literal("orderClosed"),
        ...happened,
        order: OrderOfEventSchema,
        steelFinished: nullable(boolean()),
        leftoverKg: nullable(number()),
        coilStatus
    }),
    object({
        event: literal("orderDeactivated"),
        ...happened,
        order: OrderOfEventSchema,
        reason: nullable(string()),
        coilStatus
    }),
    object({ event: literal("coilDeactivated"), ...happened, reason: nullable(string()) })
])

export const CoilDetailSchema = object({
    ...CoilListItemSchema.entries,
    consumptions: array(ConsumptionSchema),
    nextOrder: nullable(NextOrderSchema),
    log: array(LogEventSchema),
    people: object({
        createdBy: PersonSchema,
        editedBy: PersonSchema,
        deactivatedBy: PersonSchema
    })
})

export type CoilDetail = InferOutput<typeof CoilDetailSchema>
export type Consumption = CoilDetail["consumptions"][number]
export type CoilNextOrder = NonNullable<CoilDetail["nextOrder"]>
export type CoilLogEvent = CoilDetail["log"][number]

export const CoilDetailResponseSchema = object({ data: CoilDetailSchema })

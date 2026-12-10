import {
    array,
    boolean,
    nullable,
    nullish,
    number,
    object,
    picklist,
    string,
    type InferOutput
} from "valibot"
import { PART_POSITIONS } from "./die"

// An open order on its press, with each side against its goal and whether its hours are behind
const HomeOpenOrderSchema = object({
    id: number(),
    number: number(),
    shift: number(),
    subfolio: string(),
    press: object({ id: number(), number: number() }),
    die: object({ id: number(), name: string() }),
    openedAt: string(),
    parts: array(
        object({
            id: number(),
            position: picklist(PART_POSITIONS),
            goalPieces: number(),
            pieces: number(),
            partNumber: object({ id: number(), code: string(), name: string() })
        })
    ),
    hourCount: number(),
    lastHour: nullable(number()),
    lastCaptureAt: nullable(string()),
    stale: boolean()
})

const RecentOrderSchema = object({
    id: number(),
    number: number(),
    subfolio: string(),
    pressNumber: number()
})

// One of the latest things that happened
const HomeEventSchema = object({
    kind: picklist(["order_opened", "order_closed", "coil_registered", "hour_captured"]),
    at: string(),
    // Each kind brings its own: the order, the coil, the hour
    order: nullish(RecentOrderSchema),
    coil: nullish(object({ id: number(), folio: number(), materialCode: string() })),
    hour: nullish(number())
})

export const HomeResponseSchema = object({
    data: object({
        staleAfterHours: number(),
        openOrders: array(HomeOpenOrderSchema),
        pending: object({
            staleOrders: array(
                object({
                    id: number(),
                    number: number(),
                    pressNumber: number(),
                    hourCount: number(),
                    since: string()
                })
            ),
            diesMissingPartNumbers: array(
                object({ id: number(), name: string(), missing: array(picklist(PART_POSITIONS)) })
            ),
            partNumbersWithoutDie: array(object({ id: number(), code: string(), name: string() })),
            // Until each die has its material: then it becomes required
            diesWithoutMaterial: array(object({ id: number(), name: string() }))
        }),
        recent: array(HomeEventSchema)
    })
})

export type Home = InferOutput<typeof HomeResponseSchema>["data"]
export type HomeOpenOrder = InferOutput<typeof HomeOpenOrderSchema>
export type HomeEvent = InferOutput<typeof HomeEventSchema>

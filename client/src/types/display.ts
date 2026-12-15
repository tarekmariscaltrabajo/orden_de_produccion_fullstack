import { array, nullable, number, object, picklist, string, type InferOutput } from "valibot"
import { PART_POSITIONS } from "./die"

export const PRESS_STATUSES = ["producing", "paused", "idle"] as const

// A part number the press makes, by side: what it is, never how many
const ScreenPartSchema = object({
    position: picklist(PART_POSITIONS),
    partNumber: object({ code: string(), name: string() })
})

// What the screen of a press shows: its open order, or the last one it closed when idle
export const PressDisplaySchema = object({
    press: object({ id: number(), number: number() }),
    staleAfterHours: number(),
    status: picklist(PRESS_STATUSES),
    order: nullable(
        object({
            number: number(),
            lot: string(),
            shift: number(),
            openedAt: string(),
            die: object({ name: string() }),
            parts: array(ScreenPartSchema),
            lastHour: nullable(number()),
            lastCaptureAt: nullable(string())
        })
    ),
    lastOrder: nullable(
        object({
            number: number(),
            closedAt: string(),
            parts: array(ScreenPartSchema)
        })
    )
})

export const PressDisplayResponseSchema = object({ data: PressDisplaySchema })

export type PressDisplay = InferOutput<typeof PressDisplaySchema>
export type PressStatus = (typeof PRESS_STATUSES)[number]
export type ScreenPart = InferOutput<typeof ScreenPartSchema>

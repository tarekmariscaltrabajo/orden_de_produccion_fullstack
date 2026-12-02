import { PLANT_TIME_ZONE } from "../config"
import type { Shift } from "../types/order"

// When shift 1 starts and ends, in the plant's hours. Shift 2 takes the rest, shift 3's
// hours included. A proposal still to be confirmed
export const SHIFT_1_START = 7
export const SHIFT_1_END = 15

function plantParts(moment: Date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: PLANT_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        hourCycle: "h23"
    }).formatToParts(moment)
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value)
    return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") }
}

// The shift the plant is in at that moment
export function suggestedShift(moment = new Date()): Shift {
    const { hour } = plantParts(moment)
    return hour >= SHIFT_1_START && hour < SHIFT_1_END ? 1 : 2
}

// The plant's day, as 2 de diciembre de 2026, and its julian day: 336
export function plantToday(moment = new Date()) {
    const { year, month, day } = plantParts(moment)
    const julian = (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86_400_000 + 1
    const label = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("es-MX", {
        timeZone: "UTC",
        day: "numeric",
        month: "long",
        year: "numeric"
    })
    return { label, julian }
}

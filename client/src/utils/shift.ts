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

// The shift a clock hour belongs to
export function shiftOfHour(hour: number): Shift {
    return hour >= SHIFT_1_START && hour < SHIFT_1_END ? 1 : 2
}

// The shift the plant is in at that moment
export function suggestedShift(moment = new Date()): Shift {
    return shiftOfHour(plantParts(moment).hour)
}

// The plant's clock hour of a moment, 0 to 23
export function plantHour(moment = new Date()) {
    return plantParts(moment).hour
}

// A clock hour of the hourly log, as 07:00 – 08:00
export function hourLabel(hour: number) {
    const pad = (value: number) => String(value).padStart(2, "0")
    return `${pad(hour)}:00 – ${pad((hour + 1) % 24)}:00`
}

// The hours in the plant's day, which starts at 7:00: 7, 8… 23, 0… 6
export const PLANT_DAY_HOURS = Array.from({ length: 24 }, (_, i) => (i + SHIFT_1_START) % 24)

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

// The plant's day as YYYY-MM-DD, as a date field and the API take it
export function plantDay(moment = new Date()) {
    const { year, month, day } = plantParts(moment)
    const pad = (value: number) => String(value).padStart(2, "0")
    return `${year}-${pad(month)}-${pad(day)}`
}

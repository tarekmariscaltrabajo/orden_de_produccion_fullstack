import { PLANT_TIME_ZONE } from "../config"
import type { Shift } from "../types/order"

// When shift 1 starts and ends in the plant's clock, in minutes: 07:30 and 15:30. Shift 2 works
// until 23:00, but an order counts it until shift 1 starts the next day
const SHIFT_1_START = 7 * 60 + 30
const SHIFT_1_END = 15 * 60 + 30

// The hours of each shift, as the screens show them
export const SHIFT_HOURS: Record<Shift, { start: string; end: string }> = {
    1: { start: "07:30", end: "15:30" },
    2: { start: "15:30", end: "07:30" }
}

// The hourly log goes by whole clock hours, so the hour in which the shift changes goes to the
// shift that starts in it: 7 to shift 1 and 15 to shift 2
const SHIFT_1_FIRST_HOUR = 7
const SHIFT_2_FIRST_HOUR = 15

function plantParts(moment: Date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: PLANT_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(moment)
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value)
    return {
        year: get("year"),
        month: get("month"),
        day: get("day"),
        hour: get("hour"),
        minute: get("minute")
    }
}

// The shift an hour of the hourly log belongs to
export function shiftOfHour(hour: number): Shift {
    return hour >= SHIFT_1_FIRST_HOUR && hour < SHIFT_2_FIRST_HOUR ? 1 : 2
}

// The shift the plant is in at that moment
export function suggestedShift(moment = new Date()): Shift {
    const { hour, minute } = plantParts(moment)
    const now = hour * 60 + minute
    return now >= SHIFT_1_START && now < SHIFT_1_END ? 1 : 2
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

// The hours of the hourly log in the plant's day, which starts with hour 7: 7, 8… 23, 0… 6
export const PLANT_DAY_HOURS = Array.from({ length: 24 }, (_, i) => (i + SHIFT_1_FIRST_HOUR) % 24)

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

// The plant's clock, as 15:30
export function plantTime(moment = new Date()) {
    const { hour, minute } = plantParts(moment)
    const pad = (value: number) => String(value).padStart(2, "0")
    return `${pad(hour)}:${pad(minute)}`
}

// The next time a shift starts, after that moment: 07:30 or 15:30 in the plant
export function nextShiftChange(moment = new Date()) {
    const { hour, minute } = plantParts(moment)
    const now = hour * 60 + minute
    const day = 24 * 60
    // A shift that starts this very minute already started: its next one is tomorrow
    const minutesTo = (start: number) => (start - now + day) % day || day
    const wait = Math.min(minutesTo(SHIFT_1_START), minutesTo(SHIFT_1_END))
    const startOfMinute = Math.floor(moment.getTime() / 60_000) * 60_000
    return new Date(startOfMinute + wait * 60_000)
}

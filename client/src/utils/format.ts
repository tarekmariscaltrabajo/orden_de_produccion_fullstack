import { PLANT_TIME_ZONE } from "../config"
import { plantDay, plantTime } from "./shift"

// Numbers as the plant reads them: comma for thousands, point for decimals
export function formatNumber(value: number, decimals = 0) {
    return value.toLocaleString("es-MX", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    })
}

// The gross weight keeps its 10 decimals, as on the paper order
export function formatGrossWeight(value: number) {
    return value.toFixed(10)
}

// A date and time in the plant's time zone, as 30/11/2026 14:05
export function formatDateTime(iso: string) {
    return new Date(iso).toLocaleString("es-MX", {
        timeZone: PLANT_TIME_ZONE,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    })
}

// A measure with only the decimals it has, up to 4: 475, 1.75, 260.5
export function formatMeasure(value: number) {
    return value.toLocaleString("es-MX", { maximumFractionDigits: 4 })
}

// A plant day kept as YYYY-MM-DD, as 02/12/2026. It is already the plant's day: no time zone
export function formatDay(day: string) {
    const [year, month, date] = day.split("-")
    return `${date}/${month}/${year}`
}

// When something happened, short for a list: Hoy 08:12, 30/11 14:05 this year, and only the
// day before that, 30/11/2025
export function formatSeen(iso: string) {
    const moment = new Date(iso)
    const day = plantDay(moment)
    const today = plantDay()
    if (day === today) return `Hoy ${plantTime(moment)}`
    const shown = formatDay(day)
    return day.slice(0, 4) === today.slice(0, 4)
        ? `${shown.slice(0, 5)} ${plantTime(moment)}`
        : shown
}

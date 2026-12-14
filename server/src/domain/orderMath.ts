import { PLANT_TIME_ZONE } from "../config/plant"

// The plant's calendar day of a moment, as YYYY-MM-DD
export function plantDay(moment: Date) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: PLANT_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(moment)
}

// Day of the year of a YYYY-MM-DD day: 1 on January 1st, 336 on December 2nd of 2026
export function julianDay(day: string) {
    const [year, month, date] = day.split("-").map(Number)
    return (Date.UTC(year, month - 1, date) - Date.UTC(year, 0, 1)) / 86_400_000 + 1
}

// Julian day (3 digits) + press (2 digits) + shift + the coil's folio: 3360719172
export function lot(day: string, pressNumber: number, shift: number, coilFolio: number) {
    return (
        String(julianDay(day)).padStart(3, "0") +
        String(pressNumber).padStart(2, "0") +
        String(shift) +
        String(coilFolio)
    )
}

// Whole strokes a weight gives: weight ÷ gross weight, rounded down. In whole numbers, as
// hundredths of a kg and ten-billionths of a kg, so 0.1 + 0.2 kind of errors cannot round
// a stroke away when the weight is an exact multiple
export function strokes(weightKg: number, grossWeightKg: number) {
    const weight = BigInt(Math.round(weightKg * 100)) * 100_000_000n
    const gross = BigInt(grossWeightKg.toFixed(10).replace(".", ""))
    return gross > 0n ? Number(weight / gross) : 0
}

type CountedPart = { id?: number; piecesPerStroke: number }
type CountedHour = { parts?: { orderPartId: number; pieces: number; scrapPieces: number }[] }

// Strokes an order's hours used: for each part number, its pieces and scrap over its pieces
// per stroke, rounded up; the part number that needed the most. An LR die gives a left and a
// right piece per stroke, so its two sides are near each other
export function strokesUsed(parts: CountedPart[], hours: CountedHour[]) {
    let most = 0
    for (const part of parts) {
        let made = 0
        for (const hour of hours) {
            const given = hour.parts?.find((hourPart) => hourPart.orderPartId === part.id)
            made += (given?.pieces ?? 0) + (given?.scrapPieces ?? 0)
        }
        most = Math.max(most, Math.ceil(made / part.piecesPerStroke))
    }
    return most
}

// The steel those strokes took: strokes × gross weight, in kg with 2 decimals
export function steelKg(strokeCount: number, grossWeightKg: number) {
    return Math.round(strokeCount * grossWeightKg * 100) / 100
}

// Pieces a part number should give: strokes × pieces per stroke × (100% − scrap), rounded
// down. The scrap has 2 decimals, so it goes in hundredths of a percent
export function goalPieces(strokeCount: number, piecesPerStroke: number, scrapPercent: number) {
    const kept = 10_000 - Math.round(scrapPercent * 100)
    return Math.floor((strokeCount * piecesPerStroke * kept) / 10_000)
}

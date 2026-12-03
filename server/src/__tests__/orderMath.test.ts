import {
    goalPieces,
    julianDay,
    lot,
    plantDay,
    steelKg,
    strokes,
    strokesUsed
} from "../handlers/orderMath"

describe("order math", () => {
    it.each([
        ["2026-01-01", 1],
        ["2026-12-02", 336],
        ["2026-12-31", 365],
        ["2028-12-31", 366]
    ])("%s is julian day %i", (day, expected) => {
        expect(julianDay(day)).toBe(expected)
    })

    it("builds the lot: julian day, press with 2 digits, shift and folio", () => {
        expect(lot("2026-12-02", 7, 1, 9172)).toBe("3360719172")
        expect(lot("2026-01-05", 12, 2, 9054)).toBe("0051229054")
    })

    it("takes the plant's day, which is behind UTC", () => {
        expect(plantDay(new Date("2026-12-03T05:30:00Z"))).toBe("2026-12-02")
        expect(plantDay(new Date("2026-12-03T06:00:00Z"))).toBe("2026-12-03")
    })

    it("rounds the strokes down", () => {
        // 2455 kg ÷ 0.70639459 kg = 3475.4
        expect(strokes(2455, 0.70639459)).toBe(3475)
    })

    it("does not lose a stroke when the weight is an exact multiple", () => {
        // 0.3 ÷ 0.1 is 2.9999999999999996 in floating point
        expect(strokes(0.3, 0.1)).toBe(3)
        expect(strokes(1000, 0.0000785)).toBe(12738853)
    })

    it("takes the scrap off the goal and rounds it down", () => {
        expect(goalPieces(3475, 1, 2)).toBe(3405)
        expect(goalPieces(589, 2, 2)).toBe(1154)
        expect(goalPieces(100, 1, 0)).toBe(100)
        expect(goalPieces(100, 1, 2.5)).toBe(97)
    })

    it("counts the strokes used by the part number that needed the most", () => {
        const parts = [
            { id: 1, piecesPerStroke: 1 },
            { id: 2, piecesPerStroke: 1 }
        ]
        const hours = [
            {
                parts: [
                    { orderPartId: 1, pieces: 460, scrapPieces: 6 },
                    { orderPartId: 2, pieces: 458, scrapPieces: 8 }
                ]
            },
            {
                parts: [
                    { orderPartId: 1, pieces: 0, scrapPieces: 0 },
                    { orderPartId: 2, pieces: 3, scrapPieces: 0 }
                ]
            }
        ]
        expect(strokesUsed(parts, hours)).toBe(469)
        expect(strokesUsed(parts, [])).toBe(0)
    })

    it("rounds the strokes used up when a stroke gives several pieces", () => {
        // C2: 7 pieces take 4 strokes
        const hours = [{ parts: [{ orderPartId: 1, pieces: 6, scrapPieces: 1 }] }]
        expect(strokesUsed([{ id: 1, piecesPerStroke: 2 }], hours)).toBe(4)
    })

    it("weighs the steel used to the hundredth", () => {
        // 3117 × 0.70639459 kg = 2201.8319…
        expect(steelKg(3117, 0.70639459)).toBe(2201.83)
        expect(steelKg(0, 0.70639459)).toBe(0)
    })
})

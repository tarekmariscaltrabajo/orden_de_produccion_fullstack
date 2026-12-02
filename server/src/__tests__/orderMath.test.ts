import { goalPieces, julianDay, lot, plantDay, strokes } from "../handlers/orderMath"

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
})

import { afterEach, describe, expect, it, vi } from "vitest"
import {
    formatDateTime,
    formatDay,
    formatGrossWeight,
    formatMeasure,
    formatNumber,
    formatSeen
} from "../utils/format"
import { pageSlots } from "../utils/pages"
import { byPerson, initials } from "../utils/person"

describe("numbers and dates as the plant reads them", () => {
    it("writes numbers with a comma for thousands", () => {
        expect(formatNumber(1234567)).toBe("1,234,567")
        expect(formatNumber(1250.5, 2)).toBe("1,250.50")
        expect(formatMeasure(260.5)).toBe("260.5")
        expect(formatMeasure(1.75)).toBe("1.75")
        expect(formatGrossWeight(1.69658125)).toBe("1.6965812500")
    })

    it("writes a moment in the plant's time zone, and midnight as 00", () => {
        expect(formatDateTime("2026-12-03T02:15:00Z")).toBe("02/12/2026, 20:15")
        expect(formatDateTime("2026-12-02T06:05:00Z")).toBe("02/12/2026, 00:05")
    })

    it("writes a plant day as it is, without a time zone", () => {
        expect(formatDay("2026-12-02")).toBe("02/12/2026")
    })
})

describe("when something happened", () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it("is shorter the closer it is", () => {
        vi.useFakeTimers({ now: new Date("2026-12-02T18:00:00Z") })
        expect(formatSeen("2026-12-02T14:12:00Z")).toBe("Hoy 08:12")
        expect(formatSeen("2026-12-02T05:00:00Z")).toBe("01/12 23:00")
        expect(formatSeen("2025-11-30T18:00:00Z")).toBe("30/11/2025")
    })
})

describe("pages of a list", () => {
    it("shows them all up to seven", () => {
        expect(pageSlots(1, 1)).toEqual([1])
        expect(pageSlots(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    it("hides the ones far from the current page", () => {
        expect(pageSlots(4, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20])
        expect(pageSlots(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20])
        expect(pageSlots(17, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20])
    })

    it("always takes seven places and shows the current page", () => {
        for (let page = 1; page <= 20; page++) {
            expect(pageSlots(page, 20)).toHaveLength(7)
            expect(pageSlots(page, 20)).toContain(page)
        }
    })
})

describe("people", () => {
    it("takes the initials of the first two words", () => {
        expect(initials("María López Ruiz")).toBe("ML")
        expect(initials("Ana")).toBe("A")
    })

    it("says who did it, or nothing", () => {
        expect(byPerson({ id: 1, name: "Ana" })).toBe(" por Ana")
        expect(byPerson(null)).toBe("")
    })
})

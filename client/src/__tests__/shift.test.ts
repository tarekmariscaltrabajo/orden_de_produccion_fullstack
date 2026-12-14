import { describe, expect, it } from "vitest"
import {
    hourLabel,
    nextShiftChange,
    PLANT_DAY_HOURS,
    plantDay,
    plantHour,
    plantTime,
    plantToday,
    shiftOfHour,
    suggestedShift
} from "../utils/shift"

// A moment in the plant's clock, which is UTC−6 all year
const plant = (text: string) => new Date(`${text}:00-06:00`)

describe("shifts", () => {
    it.each([
        ["2026-12-02T07:29", 2],
        ["2026-12-02T07:30", 1],
        ["2026-12-02T15:29", 1],
        ["2026-12-02T15:30", 2],
        ["2026-12-02T23:59", 2],
        ["2026-12-03T00:00", 2]
    ])("at %s the plant is in shift %i", (moment, shift) => {
        expect(suggestedShift(plant(moment))).toBe(shift)
    })

    it.each([
        [6, 2],
        [7, 1],
        [14, 1],
        [15, 2],
        [0, 2]
    ])("hour %i of the log goes to shift %i", (hour, shift) => {
        expect(shiftOfHour(hour)).toBe(shift)
    })

    it.each([
        ["2026-12-02T07:29", "2026-12-02T07:30"],
        ["2026-12-02T07:30", "2026-12-02T15:30"],
        ["2026-12-02T15:30", "2026-12-03T07:30"],
        ["2026-12-31T23:00", "2027-01-01T07:30"]
    ])("after %s the next change is at %s", (moment, next) => {
        expect(nextShiftChange(plant(moment))).toEqual(plant(next))
    })

    it("counts the next change from the start of the minute", () => {
        const moment = new Date("2026-12-02T07:29:45.500-06:00")
        expect(nextShiftChange(moment)).toEqual(plant("2026-12-02T07:30"))
    })
})

describe("the plant's day", () => {
    it("goes by the plant's clock and not by UTC", () => {
        const night = new Date("2026-12-03T02:15:00Z")
        expect(plantDay(night)).toBe("2026-12-02")
        expect(plantHour(night)).toBe(20)
        expect(plantTime(night)).toBe("20:15")
    })

    it("writes midnight as 00", () => {
        expect(plantHour(plant("2026-12-02T00:05"))).toBe(0)
        expect(plantTime(plant("2026-12-02T00:05"))).toBe("00:05")
    })

    it.each([
        ["2026-01-01T12:00", 1],
        ["2026-12-02T12:00", 336],
        ["2026-12-31T12:00", 365],
        ["2028-12-31T12:00", 366]
    ])("%s is julian day %i", (moment, julian) => {
        expect(plantToday(plant(moment)).julian).toBe(julian)
    })

    it("says the day in words", () => {
        expect(plantToday(plant("2026-12-02T12:00")).label).toBe("2 de diciembre de 2026")
    })
})

describe("the hourly log", () => {
    it("labels each hour with the one that follows", () => {
        expect(hourLabel(7)).toBe("07:00 – 08:00")
        expect(hourLabel(23)).toBe("23:00 – 00:00")
    })

    it("starts the day at 7 and has every hour once", () => {
        expect(PLANT_DAY_HOURS[0]).toBe(7)
        expect(PLANT_DAY_HOURS.at(-1)).toBe(6)
        expect(new Set(PLANT_DAY_HOURS).size).toBe(24)
    })
})

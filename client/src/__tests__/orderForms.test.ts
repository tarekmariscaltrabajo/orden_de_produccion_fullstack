import { describe, expect, it } from "vitest"
import { readCloseForm, weightError } from "../actions/orderCloseActions"
import { countError, countOf, readHourForm } from "../actions/orderHourActions"
import { weightOf } from "../types/coil"

function form(values: Record<string, string | string[]>) {
    const data = new FormData()
    for (const [name, value] of Object.entries(values)) {
        for (const each of [value].flat()) data.append(name, each)
    }
    return data
}

describe("pieces typed in an hour", () => {
    it.each([
        ["450", 450],
        [" 0 ", 0],
        ["1,250", 1250],
        ["1,250,000", 1250000]
    ])("reads %s as %i", (text, count) => {
        expect(countOf(text)).toBe(count)
    })

    // 0,250 could be a decimal comma, and 1,25 is not a thousand
    it.each(["", "4.5", "-5", "0,250", "1,25", "12,50", "1e3", "450 pzas"])(
        "does not guess what %j is",
        (text) => {
            expect(countOf(text)).toBeNaN()
        }
    )

    it("asks for a 0 instead of taking empty as one", () => {
        expect(countError("", "el scrap")).toBe("Escribe el scrap. Si no hubo, pon 0.")
        expect(countError("0", "el scrap")).toBeUndefined()
    })

    it("stops at the limit of an hour", () => {
        expect(countError("1,000,000", "las piezas")).toBeUndefined()
        expect(countError("1,000,001", "las piezas")).toBe("Hasta 1,000,000 por hora.")
    })
})

describe("the hour form", () => {
    const valid = {
        hour: "7",
        shift: "1",
        orderPartId: ["12", "13"],
        "pieces-12": "1,480",
        "scrap-12": "6",
        "pieces-13": "478",
        "scrap-13": "0"
    }

    it("reads the pieces and scrap of each part number", () => {
        expect(readHourForm(form(valid))).toEqual({
            input: {
                hour: 7,
                shift: 1,
                parts: [
                    { orderPartId: 12, pieces: 1480, scrapPieces: 6 },
                    { orderPartId: 13, pieces: 478, scrapPieces: 0 }
                ]
            }
        })
    })

    it("takes hour 0, which is midnight", () => {
        expect(readHourForm(form({ ...valid, hour: "0" })).input?.hour).toBe(0)
    })

    it("says what is wrong under each field", () => {
        const { input, errors } = readHourForm(
            form({ ...valid, hour: "", shift: "", "scrap-13": "x" })
        )
        expect(input).toBeUndefined()
        expect(Object.keys(errors!).sort()).toEqual(["hour", "scrap-13", "shift"])
    })

    it("does not take an hour past 23", () => {
        expect(readHourForm(form({ ...valid, hour: "24" })).errors).toHaveProperty("hour")
    })
})

describe("weights typed for a coil or when closing an order", () => {
    it.each([
        ["38.5", 38.5],
        [".5", 0.5],
        ["5.", 5],
        ["1,250.75", 1250.75]
    ])("reads %s as %d", (text, weight) => {
        expect(weightOf(text)).toBe(weight)
    })

    it.each(["", ".", "38.555", "0,250", "1,25", "-3", "38 kg"])(
        "does not guess what %j is",
        (text) => {
            expect(weightOf(text)).toBeNaN()
        }
    )

    it("lets tips and tails be empty, but not the leftover", () => {
        expect(weightError("", "tipsAndTailsKg")).toBeUndefined()
        expect(weightError("", "leftoverKg")).toBe("Escribe lo que pesó el sobrante.")
    })

    it("does not take 0 kg of either", () => {
        expect(weightError("0", "tipsAndTailsKg")).toBeDefined()
        expect(weightError("0", "leftoverKg")).toBeDefined()
    })
})

describe("the closing form", () => {
    it("sends the leftover only when steel was left", () => {
        expect(readCloseForm(form({ tipsAndTailsKg: "20.5", steelFinished: "yes" }))).toEqual({
            input: { tipsAndTailsKg: 20.5, steelFinished: true }
        })
        expect(
            readCloseForm(form({ tipsAndTailsKg: "", steelFinished: "no", leftoverKg: "150.25" }))
        ).toEqual({ input: { tipsAndTailsKg: null, steelFinished: false, leftoverKg: 150.25 } })
    })

    it("does not look at a leftover typed before saying the steel ran out", () => {
        const read = readCloseForm(form({ steelFinished: "yes", leftoverKg: "x" }))
        expect(read.input).toEqual({ tipsAndTailsKg: null, steelFinished: true })
    })

    it("asks whether the steel ran out, and for what was left", () => {
        expect(readCloseForm(form({})).errors).toHaveProperty("steelFinished")
        expect(readCloseForm(form({ steelFinished: "no" })).errors).toHaveProperty("leftoverKg")
    })
})

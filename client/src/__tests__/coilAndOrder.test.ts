import { describe, expect, it } from "vitest"
import { safeParse } from "valibot"
import { grossWeight, NewCoilFormSchema, readNumber, strokesOf } from "../types/coil"
import {
    expectedLeftoverKg,
    NewOrderFormSchema,
    partTotals,
    type OrderDetail,
    type OrderHour
} from "../types/order"

// The same cases as the server's tests: the preview has to say what will be saved
describe("the preview of a coil", () => {
    it("has the gross weight of the label of coil 9054", () => {
        expect(grossWeight(475, 1.75, 260)).toBe(1.69658125)
    })

    it("rounds the strokes down", () => {
        expect(strokesOf(1000, 1.69658125)).toBe(589)
        expect(strokesOf(2455, 0.70639459)).toBe(3475)
    })

    it("does not lose a stroke when the weight is an exact multiple", () => {
        expect(strokesOf(133.45, 0.0785)).toBe(1700)
        expect(strokesOf(0.3, 0.1)).toBe(3)
    })

    it("gives no strokes without a gross weight", () => {
        expect(strokesOf(1000, 0)).toBe(0)
    })
})

describe("the coil form", () => {
    const label = {
        folio: "9054",
        materialId: "1",
        supplierId: "",
        invoice: " F-12345 ",
        coilNumber: "R-7788",
        weightKg: "1000",
        widthMm: "475",
        thicknessMm: "1,75",
        feedMm: "260",
        scrapPercent: "2",
        notes: ""
    }
    const read = (changes: object = {}) => safeParse(NewCoilFormSchema, { ...label, ...changes })

    it("reads the label, and a decimal comma or point in the measures", () => {
        expect(read().output).toEqual({
            folio: 9054,
            materialId: 1,
            supplierId: null,
            invoice: "F-12345",
            coilNumber: "R-7788",
            weightKg: 1000,
            widthMm: 475,
            thicknessMm: 1.75,
            feedMm: 260,
            scrapPercent: 2,
            notes: null
        })
        expect(readNumber("1.75")).toBe(1.75)
    })

    // 1,250 kg used to be saved as 1.25
    it.each([
        ["1250.5", 1250.5],
        ["1,250", 1250],
        ["12,500.75", 12500.75],
        ["50,000", 50000]
    ])("reads a weight of %s as %d kg, with commas for thousands", (text, weight) => {
        expect(read({ weightKg: text }).output).toMatchObject({ weightKg: weight })
    })

    it("says how to write a weight it cannot read", () => {
        expect(read({ weightKg: "1250,5" }).issues?.map((issue) => issue.message)).toEqual([
            "El peso debe ser un número con hasta 2 decimales, como 1250.5 o 1,250.5."
        ])
    })

    it.each([
        ["weightKg", "0.5"],
        ["weightKg", "50000.01"],
        ["weightKg", "1000.555"],
        ["weightKg", "50,000.01"],
        ["weightKg", "1250,5"],
        ["weightKg", "1,25"],
        ["weightKg", "0,250"],
        ["widthMm", "1,200"],
        ["thicknessMm", "0.05"],
        ["scrapPercent", "100"],
        ["folio", "9054.5"],
        ["folio", "9,000"],
        ["folio", "9,054"],
        ["folio", "9.000"],
        ["folio", "9191.0"],
        ["materialId", ""],
        ["invoice", "  "]
    ])("does not take %s %j", (field, value) => {
        const result = read({ [field]: value })
        expect(result.issues?.map((issue) => issue.path?.[0].key)).toEqual([field])
    })
})

// 9,000 used to be read as 9
describe("the number and the coil's folio of a new order", () => {
    const { number, coilFolio } = NewOrderFormSchema.entries

    it("reads whole numbers", () => {
        expect(safeParse(number, " 9973 ").output).toBe(9973)
        expect(safeParse(coilFolio, "9000").output).toBe(9000)
    })

    it.each(["9,000", "10,000", "9,973", "9973.5", "0", ""])("does not take %j", (text) => {
        expect(safeParse(number, text).success).toBe(false)
        expect(safeParse(coilFolio, text).success).toBe(false)
    })
})

describe("what the hours of an order add up to", () => {
    const hour = (id: number, parts: [number, number, number][]): OrderHour => ({
        id,
        hour: id,
        shift: 1,
        parts: parts.map(([orderPartId, pieces, scrapPieces]) => ({
            id: orderPartId,
            orderPartId,
            pieces,
            scrapPieces
        }))
    })

    it("adds up one part number, and 0 for one without hours", () => {
        const hours = [
            hour(7, [
                [1, 480, 6],
                [2, 478, 8]
            ]),
            hour(8, [[1, 20, 1]])
        ]
        expect(partTotals(hours, 1)).toEqual({ pieces: 500, scrap: 7 })
        expect(partTotals(hours, 2)).toEqual({ pieces: 478, scrap: 8 })
        expect(partTotals([], 1)).toEqual({ pieces: 0, scrap: 0 })
    })

    it("expects the leftover the steel used leaves, to the hundredth", () => {
        const order = { startWeightKg: 1000.3, steelUsedKg: 824.54 } as OrderDetail
        expect(expectedLeftoverKg(order, 20.5)).toBe(155.26)
        expect(expectedLeftoverKg(order, null)).toBe(175.76)
        expect(expectedLeftoverKg({ ...order, steelUsedKg: 1100 }, null)).toBe(-99.7)
    })
})

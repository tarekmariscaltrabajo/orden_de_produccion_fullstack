import { afterEach, describe, expect, it, vi } from "vitest"
import { dayError, piecesOf, quantityError, textError } from "../actions/finishedProductActions"

describe("pieces typed in a movement", () => {
    it("reads a sign only in an adjustment", () => {
        expect(piecesOf("1,200", true)).toBe(1200)
        expect(piecesOf("+5", true)).toBe(5)
        expect(piecesOf("-1,200", true)).toBe(-1200)
        expect(piecesOf("− 5", true)).toBe(-5)
        expect(piecesOf("-5", false)).toBeNaN()
    })

    it.each(["", "-", "--5", "1.5", "0,250", "1,20"])("does not guess what %j is", (text) => {
        expect(piecesOf(text, true)).toBeNaN()
    })

    it("does not take a movement of nothing, nor one past the limit", () => {
        expect(quantityError("0", "exit")).toBe("Sale al menos 1 pieza.")
        expect(quantityError("-0", "adjustment")).toBe("Un ajuste no puede ser 0.")
        expect(quantityError("-10,000,001", "adjustment")).toBe("Hasta 10,000,000 piezas.")
        expect(quantityError("-10,000,000", "adjustment")).toBeUndefined()
    })
})

describe("the day and the text of a movement", () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it("goes up to today in the plant, though it is tomorrow in UTC", () => {
        vi.useFakeTimers({ now: new Date("2026-12-03T02:00:00Z") })
        expect(dayError("2026-12-02")).toBeUndefined()
        expect(dayError("2026-12-03")).toBe("No puede ser una fecha futura.")
        expect(dayError("")).toBe("Elige la fecha.")
    })

    it("asks for a reference or a reason, each up to its limit", () => {
        expect(textError(" ", "exit")).toBe("Escribe la remisión o la factura.")
        expect(textError(" ", "adjustment")).toBe("Escribe el motivo del ajuste.")
        expect(textError("a".repeat(101), "exit")).toBe("Hasta 100 caracteres.")
        expect(textError("a".repeat(101), "adjustment")).toBeUndefined()
    })
})

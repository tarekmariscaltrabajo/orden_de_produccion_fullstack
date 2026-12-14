import { describe, expect, it } from "vitest"
import { keepsTitle } from "../utils/tabs"
import { coilUseLabel, readLot, recognize, traceAddress } from "../utils/trace"

describe("what is searched in traceability", () => {
    it.each([
        ["9054.1", "Es un subfolio"],
        ["3360719054", "Parece un lote"],
        ["9054", "Folio, orden o factura"],
        ["F-12345", "Factura o número de parte"]
    ])("guesses %s", (text, guess) => {
        expect(recognize(` ${text} `)).toBe(guess)
    })

    it("guesses nothing without text", () => {
        expect(recognize("  ")).toBeNull()
    })

    it("takes a lot apart, or not at all", () => {
        expect(readLot("3360719054")).toEqual({
            julianDay: "336",
            press: "07",
            shift: "1",
            folio: "9054"
        })
        expect(readLot("336071")).toBeNull()
    })

    it("opens each match on its screen, with what was searched", () => {
        const order = {
            id: 3,
            number: 9973,
            subfolio: "9054.0",
            lot: "3360719054",
            status: "open" as const,
            pressNumber: 7
        }
        expect(traceAddress({ kind: "lot", order }, order.lot)).toBe(
            "/trazabilidad/ordenes/3?buscar=3360719054"
        )
        const invoice = { kind: "invoice" as const, invoice: "F 1/2", supplier: null, coilCount: 2 }
        expect(traceAddress(invoice, "f 1")).toBe("/trazabilidad/facturas?buscar=F%201%2F2")
    })

    it("counts the uses of a coil from its subfolio", () => {
        expect(coilUseLabel("9054.0")).toBe("Primer uso del rollo")
        expect(coilUseLabel("9054.7")).toBe("Octavo uso del rollo")
        expect(coilUseLabel("9054.8")).toBe("Uso 9 del rollo")
    })
})

describe("screens that share their title", () => {
    it.each([
        ["/catalogos", "/catalogos/materiales", true],
        ["/catalogos/prensas", "/catalogos/prensas/4/editar", true],
        ["/administracion/usuarios", "/administracion/roles/2", true],
        ["/trazabilidad", "/trazabilidad/rollos/1", true],
        ["/catalogos/materiales", "/catalogos/materiales/1/editar", false],
        ["/catalogos/materiales", "/administracion/usuarios", false],
        ["/ordenes", "/ordenes", false]
    ])("from %s to %s: %s", (from, to, keeps) => {
        expect(keepsTitle(from, to)).toBe(keeps)
    })
})

import { describe, expect, it } from "vitest"
import { fieldLabel, fieldValue, valueOf } from "../utils/changes"

describe("the change log in the plant's words", () => {
    it("names each field, the ones of each side and permission too", () => {
        expect(fieldLabel("weightKg")).toBe("Peso")
        expect(fieldLabel("pieces.left")).toBe("Piezas IZQ")
        expect(fieldLabel("scrapPieces.center")).toBe("Scrap Central")
        expect(fieldLabel("permissions.capture_hours")).toBe("Capturar y corregir horas")
    })

    it("shows a field it does not know as it comes", () => {
        expect(fieldLabel("nuevo")).toBe("nuevo")
        expect(fieldValue("nuevo", 5)).toBe("5")
    })

    it.each([
        ["weightKg", 1250.5, "1,250.5 kg"],
        ["stockPieces", 12000, "12,000"],
        ["hour", 7, "07:00 – 08:00"],
        ["day", "2026-12-02", "02/12/2026"],
        ["status", "in_process", "En proceso"],
        ["isActive", false, "Inactivo"],
        ["permissions.deactivate", true, "Sí"],
        ["supplier", null, "Sin proveedor"],
        ["invoice", "", "Vacío"],
        ["pieces.left", 0, "0"]
    ])("reads %s %s as %s", (field, value, text) => {
        expect(fieldValue(field, value)).toBe(text)
    })

    it("takes the value a field was left with, or the one a deleted hour had", () => {
        expect(valueOf([{ field: "hour", from: 7, to: 8 }], "hour")).toBe(8)
        expect(valueOf([{ field: "hour", from: 7, to: null }], "hour")).toBe(7)
        expect(valueOf([{ field: "pieces.left", from: 5, to: 0 }], "pieces.left")).toBe(0)
        expect(valueOf([], "hour")).toBeNull()
    })
})

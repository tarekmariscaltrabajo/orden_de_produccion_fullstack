import { describe, expect, it } from "vitest"
import { safeParse } from "valibot"
import { codeSchema } from "../types/code"
import { DieFormSchema, typeFromName } from "../types/die"
import { PartNumberFormSchema } from "../types/partNumber"
import { isEasyPin, normalUsername, UserFieldsSchema } from "../types/user"

describe("codes", () => {
    const read = (text: string) => safeParse(codeSchema("código", 20), text)

    it("saves it in uppercase and with single spaces", () => {
        expect(read("  ac-cmal  3004/lr ").output).toBe("AC-CMAL 3004/LR")
    })

    it.each([
        ["AÑO", "«Ñ»"],
        ["STRASßE", "«ß»"],
        ["AC 1", "un espacio especial o un carácter invisible"],
        ["AC​1", "un espacio especial o un carácter invisible"]
    ])("says which character %j cannot have", (text, named) => {
        expect(read(text).issues?.[0].message).toContain(named)
    })

    it("needs a letter or a digit, and fits its limit", () => {
        expect(read("-._").success).toBe(false)
        expect(read("").success).toBe(false)
        expect(read("A".repeat(20)).success).toBe(true)
        expect(read("A".repeat(21)).success).toBe(false)
    })
})

describe("dies", () => {
    it("takes the type from the end of the name", () => {
        expect(typeFromName("trp-co-alb-3004-lr ")).toEqual({ kind: "LR", piecesPerStroke: 1 })
        expect(typeFromName("TRP-TI-P42-104-C2")).toEqual({ kind: "C", piecesPerStroke: 2 })
        expect(typeFromName("TRP-TI-P42-104-C16")).toBeUndefined()
        expect(typeFromName("TRP-C2-OTRO")).toBeUndefined()
    })

    it("always saves an LR with 1 piece of each side", () => {
        const form = { name: "T-LR", kind: "LR", piecesPerStroke: "4", pressIds: ["1", "2"] }
        expect(safeParse(DieFormSchema, form).output).toMatchObject({
            piecesPerStroke: 1,
            pressIds: [1, 2],
            speedGpm: null,
            materialId: null,
            isActive: false
        })
    })
})

describe("part numbers", () => {
    const form = { code: "ESB3004D", name: "Derecha", notes: "", isActive: "on" }

    it("needs a side when it has a die", () => {
        const result = safeParse(PartNumberFormSchema, { ...form, dieId: "3", position: "" })
        expect(result.issues?.map((issue) => issue.path?.[0].key)).toEqual(["position"])
    })

    it("drops the side when it has no die", () => {
        const result = safeParse(PartNumberFormSchema, { ...form, dieId: "", position: "left" })
        expect(result.output).toMatchObject({ dieId: null, position: null, isActive: true })
    })
})

describe("users", () => {
    it("writes the username as the server saves it", () => {
        expect(normalUsername(" María.LÓPEZ ")).toBe("maria.lopez")
        const user = { username: "Ana_1", name: " Ana   Torres ", roleId: "2" }
        expect(safeParse(UserFieldsSchema, user).output).toEqual({
            username: "ana_1",
            name: "Ana Torres",
            roleId: 2
        })
    })

    it.each(["a", ".ana", "ana-", "ana torres"])("does not take the username %j", (username) => {
        const result = safeParse(UserFieldsSchema, { username, name: "Ana", roleId: "2" })
        expect(result.success).toBe(false)
    })

    it("knows the PINs anyone would try first", () => {
        for (const pin of ["0000", "1234", "4321", "6789"]) expect(isEasyPin(pin)).toBe(true)
        for (const pin of ["1235", "1357", "9012"]) expect(isEasyPin(pin)).toBe(false)
    })
})

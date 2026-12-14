import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { isShiftOver, returnPath, signInPath, startShift } from "../utils/session"

const plant = (text: string) => new Date(`${text}:00-06:00`)

describe("the way back after signing in", () => {
    const back = (from: string) =>
        returnPath(new URL(`http://app/entrar?volver=${encodeURIComponent(from)}`))

    it("keeps the screen and its filters", () => {
        const path = signInPath({ pathname: "/ordenes", search: "?estado=abierta&pagina=2" })
        expect(returnPath(new URL(path, "http://app"))).toBe("/ordenes?estado=abierta&pagina=2")
    })

    it("leaves the home screen out of the address", () => {
        expect(signInPath({ pathname: "/", search: "" })).toBe("/entrar")
        expect(returnPath(new URL("http://app/entrar"))).toBe("/")
    })

    it.each(["https://otro.com", "//otro.com", "/\\otro.com", "otro.com", "javascript:alert(1)"])(
        "never goes to another site: %s",
        (from) => {
            expect(back(from)).toBe("/")
        }
    )

    it("never goes back to the sign-in screens, only to one that starts alike", () => {
        expect(back("/entrar")).toBe("/")
        expect(back("/entrar/elegir")).toBe("/")
        expect(back("/entrar?volver=/ordenes")).toBe("/")
        expect(back("/entradas")).toBe("/entradas")
    })
})

describe("asking who goes on", () => {
    beforeEach(() => {
        const kept = new Map<string, string>()
        vi.stubGlobal("localStorage", {
            getItem: (key: string) => kept.get(key) ?? null,
            setItem: (key: string, value: string) => kept.set(key, value)
        })
    })
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it("asks at the next change of shift, and not before", () => {
        startShift(plant("2026-12-02T08:00"))
        expect(isShiftOver(plant("2026-12-02T15:29"))).toBe(false)
        expect(isShiftOver(plant("2026-12-02T15:30"))).toBe(true)
    })

    it("counts whoever comes in half an hour early as the next shift", () => {
        startShift(plant("2026-12-02T07:05"))
        expect(isShiftOver(plant("2026-12-02T07:30"))).toBe(false)
        expect(isShiftOver(plant("2026-12-02T15:30"))).toBe(true)
    })

    it("starts counting when nothing was kept", () => {
        expect(isShiftOver(plant("2026-12-02T08:00"))).toBe(false)
        expect(isShiftOver(plant("2026-12-02T15:30"))).toBe(true)
    })
})

import { describe, expect, it } from "vitest"
import {
    daysFrom,
    idFrom,
    pageFrom,
    pageSizeFrom,
    redirectPastLastPage,
    wholeNumberFrom
} from "../utils/address"

const url = (search: string) => new URL(`http://app/ordenes?${search}`)

describe("ids and numbers in the address", () => {
    it("reads plain digits only", () => {
        expect(idFrom("16")).toBe(16)
        for (const wrong of [undefined, "", "0", "016", "0x10", "1e3", "-1", "1.5", " 1"]) {
            expect(idFrom(wrong)).toBeNaN()
        }
    })

    it("leaves out a number the API would reject", () => {
        expect(wholeNumberFrom("2147483647")).toBe(2147483647)
        for (const wrong of [null, "", "0", "2147483648", "12a"]) {
            expect(wholeNumberFrom(wrong)).toBeUndefined()
        }
    })
})

describe("days in the address", () => {
    const days = (search: string) => daysFrom(new URLSearchParams(search))

    it("reads both, and swaps them when they are backwards", () => {
        const range = { from: "2026-12-01", to: "2026-12-05" }
        expect(days("desde=2026-12-01&hasta=2026-12-05")).toEqual(range)
        expect(days("desde=2026-12-05&hasta=2026-12-01")).toEqual(range)
    })

    it("leaves out a day that is not in the calendar", () => {
        expect(days("desde=2026-02-30&hasta=2026-13-01")).toEqual({ from: "", to: "" })
        expect(days("desde=2028-02-29")).toEqual({ from: "2028-02-29", to: "" })
        expect(days("desde=1/12/2026")).toEqual({ from: "", to: "" })
    })
})

describe("pages in the address", () => {
    it("is page 1 when the address has none, or one the API would reject", () => {
        expect(pageFrom(url("pagina=3"))).toBe(3)
        for (const search of ["", "pagina=0", "pagina=-1", "pagina=1.5", "pagina=1000001"]) {
            expect(pageFrom(url(search))).toBe(1)
        }
    })

    it("takes only the sizes the list offers", () => {
        expect(pageSizeFrom(url("filas=50"))).toBe(50)
        expect(pageSizeFrom(url("filas=51"))).toBe(20)
        expect(pageSizeFrom(url(""))).toBe(20)
    })

    // Where it redirects to, or null when the address is already right
    function redirected(search: string, page: number) {
        try {
            redirectPastLastPage(url(search), { page })
            return null
        } catch (response) {
            return (response as Response).headers.get("Location")
        }
    }

    it("fixes the address of a page past the last one, and keeps the filters", () => {
        expect(redirected("pagina=2", 2)).toBeNull()
        expect(redirected("estado=abierta&pagina=9", 4)).toBe("/ordenes?estado=abierta&pagina=4")
        expect(redirected("estado=abierta&pagina=9", 1)).toBe("/ordenes?estado=abierta")
    })
})

import { describe, expect, it } from "vitest"
import { columnOf, nextSortSearch, orderSortColumns, readSort, sortWords } from "../utils/sort"

const read = (search: string) => readSort(new URL(`http://app/ordenes?${search}`), orderSortColumns)
const goal = columnOf(orderSortColumns, "meta")
const date = columnOf(orderSortColumns, "fecha")

describe("the sort in the address", () => {
    it("reads the column and the way", () => {
        expect(read("ordenar=meta&sentido=desc")).toEqual({
            by: "meta",
            api: "goal",
            direction: "desc"
        })
    })

    it("uses the column's first way without one, or with a wrong one", () => {
        expect(read("ordenar=meta")?.direction).toBe("asc")
        expect(read("ordenar=fecha")?.direction).toBe("desc")
        expect(read("ordenar=meta&sentido=arriba")?.direction).toBe("asc")
    })

    it("has none for a column the list does not have", () => {
        expect(read("")).toBeUndefined()
        expect(read("ordenar=goal")).toBeUndefined()
    })
})

describe("clicks on a column", () => {
    const click = (search: string, column = goal) =>
        nextSortSearch(search, column, read(search.slice(1)))

    it("goes one way, then the other, then back to the usual order", () => {
        const first = click("?estado=abierta")
        const second = click(first)
        expect(first).toBe("?estado=abierta&ordenar=meta&sentido=asc")
        expect(second).toBe("?estado=abierta&ordenar=meta&sentido=desc")
        expect(click(second)).toBe("?estado=abierta")
    })

    it("starts a date with the newest", () => {
        const first = click("", date)
        expect(first).toBe("?ordenar=fecha&sentido=desc")
        expect(click(first, date)).toBe("?ordenar=fecha&sentido=asc")
    })

    it("starts over on another column, and goes back to the first page", () => {
        expect(click("?pagina=3&ordenar=fecha&sentido=desc")).toBe("?ordenar=meta&sentido=asc")
    })

    it("gives an address that clears the search when nothing is left", () => {
        expect(click("?ordenar=meta&sentido=desc")).toBe("?")
    })
})

describe("how a column says its order", () => {
    it("uses its own words, or the ones of what it holds", () => {
        expect(sortWords(goal, "asc")).toBe("de menor a mayor")
        expect(sortWords(columnOf(orderSortColumns, "estado"), "desc")).toBe("abiertas al final")
    })
})

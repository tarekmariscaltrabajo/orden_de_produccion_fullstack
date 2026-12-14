import { AxiosError } from "axios"
import { describe, expect, it } from "vitest"
import { ERRORS } from "../../../server/src/domain/errors"
import { API_ERROR_CODES, problemsOf } from "../utils/apiError"
import { coilProblemMessage } from "../utils/orderMessages"

describe("the codes of the API's errors", () => {
    it("are all ones the server has", () => {
        const unknown = API_ERROR_CODES.filter((code) => !(code in ERRORS))
        expect(unknown).toEqual([])
    })

    it("has no errors when the API did not answer", () => {
        expect(problemsOf(new AxiosError("Network Error"))).toEqual([])
        expect(problemsOf(new TypeError("other"))).toEqual([])
    })
})

describe("why a coil cannot go in a new order", () => {
    it("names the open order, or the die it ran on", () => {
        const open = { code: "coil_in_open_order" as const, details: { orderNumber: 9973 } }
        const other = { code: "coil_of_another_die" as const, details: { dieName: "TRP-1" } }
        expect(coilProblemMessage(open)).toContain("9973")
        expect(coilProblemMessage(other)).toContain("TRP-1")
    })
})

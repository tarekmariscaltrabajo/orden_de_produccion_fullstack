import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios"
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router"
import { afterEach, describe, expect, it, vi } from "vitest"
import { movementAction } from "../actions/finishedProductActions"
import { editMaterialAction } from "../actions/materialActions"
import { closeOrderAction } from "../actions/orderCloseActions"
import { orderPreviewLoader } from "../loaders/orderLoaders"
import { api } from "../services/api"
import { getAllActiveFinishedProducts } from "../services/FinishedProductService"
import { getAllUsers } from "../services/UserService"

// Only the network is fake: what the API answers to each request
afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
})

function refused(status: number, error: object) {
    const config = { headers: new AxiosHeaders() }
    const data = { errors: [error] }
    const response: AxiosResponse = { status, data, config, headers: {}, statusText: "" }
    return new AxiosError("Refused", undefined, config, null, response)
}

// An action as the router calls it, with what the form of record 1 sends
function send(
    action: (args: ActionFunctionArgs) => Promise<unknown>,
    values: Record<string, string>
) {
    const request = new Request("http://app/", {
        method: "POST",
        body: new URLSearchParams(values)
    })
    return action({ request, params: { id: "1" } } as unknown as ActionFunctionArgs)
}

describe("what the API refuses, in the plant's words", () => {
    const material = { code: "AC-1", description: "", isActive: "on" }

    it.each([
        ["code_taken", "Ya existe un material con ese código."],
        ["material_code_fixed", "Ya no se puede cambiar: el material tiene rollos."],
        ["a_newer_code", "Revisa este dato."]
    ])("tells a material's conflicts apart: %s", async (code, message) => {
        vi.spyOn(api, "put").mockRejectedValue(refused(409, { code, path: "code" }))
        expect(await send(editMaterialAction, material)).toEqual({ errors: { code: [message] } })
    })

    it("leaves any other failure to the error screen", async () => {
        const failure = refused(500, { code: "internal_error" })
        vi.spyOn(api, "put").mockRejectedValue(failure)
        await expect(send(editMaterialAction, material)).rejects.toBe(failure)
    })

    it("says how many pieces there are when an exit takes more", async () => {
        vi.useFakeTimers({ now: new Date("2026-12-02T18:00:00Z"), toFake: ["Date"] })
        vi.spyOn(api, "post").mockRejectedValue(
            refused(409, { code: "not_enough_stock", details: { stockPieces: 1200 } })
        )
        const exit = {
            kind: "exit",
            partNumberId: "3",
            quantity: "1,300",
            day: "2026-12-01",
            text: "R-1"
        }

        expect(await send(movementAction, exit)).toEqual({
            errors: { quantity: ["No hay tantas: la existencia es 1,200."] }
        })
    })

    it("puts a closing the API refuses under its field, or on the form", async () => {
        const closing = { steelFinished: "no", leftoverKg: "900" }
        const patch = vi.spyOn(api, "patch")
        patch.mockRejectedValueOnce(refused(400, { code: "leftover_too_heavy" }))
        expect(await send(closeOrderAction, closing)).toHaveProperty("errors.leftoverKg")
        patch.mockRejectedValueOnce(refused(409, { code: "a_newer_code" }))
        expect(await send(closeOrderAction, closing)).toHaveProperty("errors.form")
    })
})

describe("the order worked out while it is filled in", () => {
    const preview = (status: number, code: string) => {
        vi.spyOn(api, "post").mockRejectedValue(refused(status, { code }))
        const address = "http://app/ordenes/nueva/calculo?dieId=1&pressId=1&shift=1&coilFolio=9054"
        return orderPreviewLoader({
            request: new Request(address)
        } as unknown as LoaderFunctionArgs)
    }

    it("says why the server turns it down", async () => {
        expect(await preview(409, "coil_consumed")).toEqual({
            state: "rejected",
            problem: { code: "coil_consumed" }
        })
        expect(await preview(400, "press_inactive")).toHaveProperty("state", "rejected")
    })

    it("does not blame the coil when the server fails", async () => {
        expect(await preview(500, "internal_error")).toEqual({ state: "failed" })
    })
})

describe("lists to choose from", () => {
    const TOTAL = 205

    // The API gives up to 100 per page: 205 rows take 3
    const answerInPages = (row: (id: number) => object) =>
        vi.spyOn(api, "get").mockImplementation(async (_url, config) => {
            const { page, limit } = config!.params as { page: number; limit: number }
            const first = (page - 1) * limit
            const data = Array.from({ length: Math.min(limit, TOTAL - first) }, (_, i) =>
                row(first + i + 1)
            )
            const meta = { page, limit, total: TOTAL, totalPages: Math.ceil(TOTAL / limit) }
            return { data: { data, meta } }
        })
    const everyId = Array.from({ length: TOTAL }, (_, i) => i + 1)

    it("brings every user, the inactive too", async () => {
        const get = answerInPages((id) => ({
            id,
            username: `u${id}`,
            name: `Persona ${id}`,
            role: { id: 1, name: "Operador", isAdmin: false },
            mustChangeSecret: false,
            isActive: true,
            lastLoginAt: null
        }))
        const users = await getAllUsers()

        expect(users.map((user) => user.id)).toEqual(everyId)
        expect(get).toHaveBeenCalledTimes(3)
        expect(get.mock.calls[0][1]?.params).toMatchObject({ includeInactive: "true" })
    })

    it("brings every active part number with its stock", async () => {
        const get = answerInPages((id) => ({
            id,
            code: `NP-${id}`,
            name: "Parte",
            position: null,
            isActive: true,
            die: null,
            stockPieces: id,
            openPieces: 0,
            lastMovement: null
        }))
        const parts = await getAllActiveFinishedProducts()

        expect(parts.map((part) => part.id)).toEqual(everyId)
        expect(get).toHaveBeenCalledTimes(3)
        expect(get.mock.calls[0][1]?.params).toMatchObject({ includeInactive: undefined })
    })
})

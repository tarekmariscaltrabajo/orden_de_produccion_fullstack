import type { Response } from "supertest"
import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Press from "../models/Press.model"
import Material from "../models/Material.model"
import SteelCoil, { grossWeight } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import PartNumber from "../models/PartNumber.model"
import ProductionOrder from "../models/ProductionOrder.model"

beforeAll(async () => {
    await db.sync({ force: true })
    await signIn()
})

beforeEach(async () => {
    await Press.truncate({ cascade: true, restartIdentity: true })
})

afterAll(async () => {
    await db.close()
})

const validPress = { number: 4 }

async function createPress(body: object) {
    return request(server).post("/api/presses").send(body)
}

const numbers = (res: Response) => res.body.data.map((press: { number: number }) => press.number)

describe("POST /api/presses", () => {
    it("creates a press and returns 201", async () => {
        const res = await createPress(validPress)

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            number: 4,
            notes: null,
            isActive: true
        })
    })

    it("returns 400 when the number is missing", async () => {
        const res = await createPress({})

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Number is required", path: "number" }
        ])
    })

    it("accepts numbers from 1 to 99", async () => {
        const first = await createPress({ number: 1 })
        const last = await createPress({ number: 99 })

        expect([first.status, last.status]).toEqual([201, 201])
    })

    it("rejects a number that is not a whole number from 1 to 99", async () => {
        for (const number of [0, 100, -4, 4.5, "4", null, true]) {
            const res = await createPress({ number })

            expect(res.status).toBe(400)
            expect(res.body.errors).toEqual([
                {
                    code: "invalid_value",
                    msg: "Number must be a whole number from 1 to 99",
                    path: "number"
                }
            ])
        }
    })

    it("returns 409 when the number already exists", async () => {
        await createPress(validPress)
        const res = await createPress(validPress)

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "number_taken", msg: "Number already exists", path: "number" }
        ])
    })

    it("saves the notes trimmed", async () => {
        const res = await createPress({ ...validPress, notes: "  Para piezas chicas  " })

        expect(res.body.data.notes).toBe("Para piezas chicas")
    })

    it("saves empty or null notes as null", async () => {
        const empty = await createPress({ number: 1, notes: "   " })
        const nulled = await createPress({ number: 2, notes: null })

        expect(empty.body.data.notes).toBeNull()
        expect(nulled.body.data.notes).toBeNull()
    })

    it("rejects notes longer than 255 characters", async () => {
        const res = await createPress({ ...validPress, notes: "a".repeat(256) })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Notes must be up to 255 characters", path: "notes" }
        ])
    })

    it("creates an inactive press when isActive is false", async () => {
        const res = await createPress({ ...validPress, isActive: false })

        expect(res.body.data.isActive).toBe(false)
    })

    it("rejects an isActive that is not a boolean", async () => {
        const res = await createPress({ ...validPress, isActive: "false" })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "isActive must be true or false", path: "isActive" }
        ])
    })

    it("ignores fields it does not accept", async () => {
        const res = await createPress({ ...validPress, id: 500, tonnage: 400 })

        expect(res.body.data.id).toBe(1)
        expect(res.body.data).not.toHaveProperty("tonnage")
    })
})

describe("GET /api/presses", () => {
    it("returns an empty list", async () => {
        const res = await request(server).get("/api/presses")

        expect(res.status).toBe(200)
        expect(res.body).toEqual({ data: [] })
    })

    it("returns every press in number order, without pages", async () => {
        for (const number of [
            9, 1, 4, 10, 2, 7, 3, 5, 8, 6, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21
        ]) {
            await createPress({ number })
        }

        const res = await request(server).get("/api/presses")

        expect(numbers(res)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1))
        expect(res.body).not.toHaveProperty("meta")
    })

    it("leaves out the inactive presses", async () => {
        await createPress({ number: 1 })
        await createPress({ number: 2, isActive: false })

        const res = await request(server).get("/api/presses")

        expect(numbers(res)).toEqual([1])
    })

    it("includes the inactive presses when includeInactive is true", async () => {
        await createPress({ number: 1 })
        await createPress({ number: 2, isActive: false })

        const res = await request(server).get("/api/presses?includeInactive=true")

        expect(numbers(res)).toEqual([1, 2])
    })

    it("returns 400 for an invalid includeInactive", async () => {
        const res = await request(server).get("/api/presses?includeInactive=yes")

        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("includeInactive")
    })
})

describe("GET /api/presses/:id", () => {
    it("returns the press", async () => {
        await createPress(validPress)

        const res = await request(server).get("/api/presses/1")

        expect(res.status).toBe(200)
        expect(res.body.data.number).toBe(4)
    })

    it("returns an inactive press too", async () => {
        await createPress({ ...validPress, isActive: false })

        const res = await request(server).get("/api/presses/1")

        expect(res.status).toBe(200)
        expect(res.body.data.isActive).toBe(false)
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server).get("/api/presses/99")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "press_not_found", msg: "Press not found" }])
    })

    it("returns 400 for an invalid id", async () => {
        const res = await request(server).get("/api/presses/abc")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ code: "invalid_value", msg: "Invalid ID", path: "id" }])
    })
})

describe("PUT /api/presses/:id", () => {
    const update = { number: 5, notes: "Para piezas chicas", isActive: true }

    it("updates the press", async () => {
        await createPress(validPress)

        const res = await request(server).put("/api/presses/1").send(update)

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject(update)
    })

    it("deactivates the press", async () => {
        await createPress(validPress)

        const res = await request(server)
            .put("/api/presses/1")
            .send({ ...validPress, isActive: false })

        expect(res.body.data.isActive).toBe(false)
    })

    it("clears the notes when they are not sent", async () => {
        await createPress({ ...validPress, notes: "Para piezas chicas" })

        const res = await request(server)
            .put("/api/presses/1")
            .send({ ...validPress, isActive: true })

        expect(res.body.data.notes).toBeNull()
    })

    it("keeps its own number", async () => {
        await createPress(validPress)

        const res = await request(server)
            .put("/api/presses/1")
            .send({ ...validPress, notes: "Revisada", isActive: true })

        expect(res.status).toBe(200)
        expect(res.body.data.number).toBe(4)
    })

    it("returns 409 when the number belongs to another press", async () => {
        await createPress({ number: 4 })
        await createPress({ number: 5 })

        const res = await request(server).put("/api/presses/2").send({ number: 4, isActive: true })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "number_taken", msg: "Number already exists", path: "number" }
        ])
    })

    it("returns 400 when isActive is missing", async () => {
        await createPress(validPress)

        const res = await request(server).put("/api/presses/1").send(validPress)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "isActive is required", path: "isActive" }
        ])
    })

    it("returns 400 for an invalid number", async () => {
        await createPress(validPress)

        const res = await request(server)
            .put("/api/presses/1")
            .send({ number: 100, isActive: true })

        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("number")
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server)
            .put("/api/presses/99")
            .send({ ...validPress, isActive: true })

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "press_not_found", msg: "Press not found" }])
    })

    it("returns 400 for an invalid id", async () => {
        const res = await request(server)
            .put("/api/presses/abc")
            .send({ ...validPress, isActive: true })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ code: "invalid_value", msg: "Invalid ID", path: "id" }])
    })
})

describe("the number of a press in orders", () => {
    // Press 4 (1) runs die 1, with its left and right part numbers; coils 9054 (1) and 9055 (2)
    beforeEach(async () => {
        await SteelCoil.truncate({ cascade: true, restartIdentity: true })
        await Material.truncate({ cascade: true, restartIdentity: true })
        await PartNumber.truncate({ cascade: true, restartIdentity: true })
        await Die.truncate({ cascade: true, restartIdentity: true })

        const press = await Press.create({ number: 4 })
        const material = await Material.create({ code: "AC-CMAL3004LR" })
        const die = await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 })
        await die.$set("presses", [press])
        await PartNumber.create({
            code: "ESB3004I-AA",
            name: "Izq",
            dieId: die.id,
            position: "left"
        })
        await PartNumber.create({
            code: "ESB3004D-AA",
            name: "Der",
            dieId: die.id,
            position: "right"
        })
        for (const folio of [9054, 9055]) {
            await SteelCoil.create({
                folio,
                materialId: material.id,
                invoice: "F-1",
                coilNumber: `R-${folio}`,
                weightKg: 1000,
                widthMm: 475,
                thicknessMm: 1.75,
                feedMm: 260,
                grossWeightKg: grossWeight(475, 1.75, 260)
            })
        }
    })

    const createOrder = (number: number, coilFolio: number) =>
        request(server)
            .post("/api/orders")
            .send({ number, dieId: 1, pressId: 1, shift: 1, coilFolio })
            .expect(201)
    const edit = (body: object) =>
        request(server)
            .put("/api/presses/1")
            .send({ number: 4, isActive: true, ...body })

    it("says how many open or closed orders use the press", async () => {
        await createOrder(9973, 9054)
        await createOrder(9974, 9055)
        await ProductionOrder.update({ status: "closed" }, { where: { id: 2 } })

        const list = await request(server).get("/api/presses")
        expect(list.body.data[0]).toMatchObject({ number: 4, orderCount: 2 })
        const detail = await request(server).get("/api/presses/1")
        expect(detail.body.data.orderCount).toBe(2)
    })

    it("keeps the number of a press in orders: their lots carry it", async () => {
        await createOrder(9973, 9054)

        const res = await edit({ number: 5 })
        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "press_number_fixed",
                msg: "Number cannot change: the press is in orders",
                path: "number"
            }
        ])
        expect((await request(server).get("/api/presses/1")).body.data.number).toBe(4)
    })

    it("still changes its notes and whether it is active", async () => {
        await createOrder(9973, 9054)

        const res = await edit({ notes: "300 toneladas", isActive: false })
        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            number: 4,
            notes: "300 toneladas",
            isActive: false,
            orderCount: 1
        })
    })

    it("lets a press whose only order was deactivated change its number", async () => {
        await createOrder(9973, 9054)
        await request(server)
            .patch("/api/orders/1/deactivate")
            .send({ reason: "Prensa equivocada" })
            .expect(200)

        const res = await edit({ number: 5 })
        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ number: 5, orderCount: 0 })
    })
})

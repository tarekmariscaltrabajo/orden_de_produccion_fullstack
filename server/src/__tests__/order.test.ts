import type { Response } from "supertest"
import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import SteelCoil, { grossWeight } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import PartNumber from "../models/PartNumber.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import ChangeLog from "../models/ChangeLog.model"
import Role, { PERMISSIONS } from "../models/Role.model"
import User from "../models/User.model"
import { MAX_ATTEMPTS } from "../domain/signIn"
import { hashSecret } from "../domain/credentials"

// Only the clock is fake: 2 December 2026 at 9:00 in the plant, julian day 336
beforeAll(async () => {
    jest.useFakeTimers({
        now: new Date("2026-12-02T15:00:00Z"),
        doNotFake: [
            "hrtime",
            "nextTick",
            "performance",
            "queueMicrotask",
            "requestAnimationFrame",
            "cancelAnimationFrame",
            "requestIdleCallback",
            "cancelIdleCallback",
            "setImmediate",
            "clearImmediate",
            "setInterval",
            "clearInterval",
            "setTimeout",
            "clearTimeout"
        ]
    })
    await db.sync({ force: true })
    await signIn()
})

afterAll(async () => {
    jest.useRealTimers()
    await db.close()
})

// Ids, by creation order:
// presses 4 (1), 7 (2) and 9 (3, inactive);
// die 1 LR on presses 4 and 7, with a left and a right part number;
// die 2 C2 on press 7, with its center part number;
// die 3 LR on press 4, with only a left part number;
// coils 9054 (1) and 9055 (2), 1000 kg with the label of 9054: 589 strokes
beforeEach(async () => {
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    await PartNumber.truncate({ cascade: true, restartIdentity: true })
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })

    const material = await Material.create({ code: "AC-CMAL3004LR" })
    const [press4, press7] = [await Press.create({ number: 4 }), await Press.create({ number: 7 })]
    await Press.create({ number: 9, isActive: false })

    const lr = await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 })
    await lr.$set("presses", [press4, press7])
    await PartNumber.create({ code: "ESB3004D-AA", name: "Der", dieId: lr.id, position: "right" })
    await PartNumber.create({ code: "ESB3004I-AA", name: "Izq", dieId: lr.id, position: "left" })

    const c2 = await Die.create({ name: "TRP-TI-P42-104-C2", kind: "C", piecesPerStroke: 2 })
    await c2.$set("presses", [press7])
    await PartNumber.create({
        code: "T15-DC-0104",
        name: "Centro",
        dieId: c2.id,
        position: "center"
    })

    const half = await Die.create({ name: "TRP-ED-WL-4000-LR", kind: "LR", piecesPerStroke: 1 })
    await half.$set("presses", [press4])
    await PartNumber.create({ code: "308009504000", name: "Izq", dieId: half.id, position: "left" })

    for (const folio of [9054, 9055]) {
        await SteelCoil.create({
            folio,
            materialId: material.id,
            invoice: "F-12345",
            coilNumber: "R-7788",
            weightKg: 1000,
            widthMm: 475,
            thicknessMm: 1.75,
            feedMm: 260,
            grossWeightKg: grossWeight(475, 1.75, 260)
        })
    }
})

const validOrder = { number: 9973, dieId: 1, pressId: 2, shift: 1, coilFolio: 9054 }

const createOrder = (changes: object = {}) =>
    request(server)
        .post("/api/orders")
        .send({ ...validOrder, ...changes })

const preview = (changes: object = {}) => {
    const { number, ...plan } = { ...validOrder, ...changes }
    return request(server).post("/api/orders/preview").send(plan)
}

const coilStatus = async (folio: number) => (await SteelCoil.findOne({ where: { folio } }))!.status

describe("POST /api/orders/preview", () => {
    it("computes the order without saving it", async () => {
        const res = await preview()

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            orderDate: "2026-12-02",
            lot: "3360719054",
            shift: 1,
            coilSequence: 0,
            subfolio: "9054.0",
            startWeightKg: 1000,
            grossWeightKg: 1.69658125,
            scrapPercent: 2,
            strokes: 589,
            coil: { id: 1, folio: 9054, status: "available", material: { code: "AC-CMAL3004LR" } },
            die: { id: 1, name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 },
            press: { id: 2, number: 7 }
        })
        expect(await ProductionOrder.count()).toBe(0)
        expect(await coilStatus(9054)).toBe("available")
    })

    it("gives a goal to each part number: left, then right", async () => {
        const res = await preview()

        // 589 strokes × 1 piece × 98%, rounded down
        expect(res.body.data.parts).toEqual([
            {
                partNumberId: 2,
                partNumber: { id: 2, code: "ESB3004I-AA", name: "Izq" },
                position: "left",
                piecesPerStroke: 1,
                goalPieces: 577
            },
            {
                partNumberId: 1,
                partNumber: { id: 1, code: "ESB3004D-AA", name: "Der" },
                position: "right",
                piecesPerStroke: 1,
                goalPieces: 577
            }
        ])
    })

    it("counts every piece of a C die", async () => {
        const res = await preview({ dieId: 2 })

        // 589 strokes × 2 pieces × 98%, rounded down
        expect(res.body.data.parts).toEqual([
            expect.objectContaining({ position: "center", piecesPerStroke: 2, goalPieces: 1154 })
        ])
    })

    it("puts the press with 2 digits and the shift in the lot", async () => {
        const res = await preview({ pressId: 1, shift: 2 })

        expect(res.body.data.lot).toBe("3360429054")
    })

    it("takes the plant's day, not UTC's", async () => {
        // 11:30 p.m. of 2 December in the plant is already 3 December in UTC
        jest.setSystemTime(new Date("2026-12-03T05:30:00Z"))
        const res = await preview()
        jest.setSystemTime(new Date("2026-12-02T15:00:00Z"))

        expect(res.body.data.orderDate).toBe("2026-12-02")
        expect(res.body.data.lot).toBe("3360719054")
    })

    it.each([
        [{ dieId: 99 }, "die_does_not_exist", "dieId"],
        [{ dieId: 3 }, "die_missing_part_numbers", "dieId"],
        [{ pressId: 99 }, "press_does_not_exist", "pressId"],
        [{ pressId: 3 }, "press_inactive", "pressId"],
        [{ dieId: 2, pressId: 1 }, "die_not_on_press", "pressId"],
        [{ coilFolio: 1 }, "coil_does_not_exist", "coilFolio"]
    ])("returns 400 for %j: %s", async (changes, code, path) => {
        const res = await preview(changes)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([expect.objectContaining({ code, path })])
    })

    it("returns 400 when the die is inactive", async () => {
        await Die.update({ isActive: false }, { where: { id: 1 } })
        const res = await preview()

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "die_inactive", msg: "Die is inactive", path: "dieId" }
        ])
    })

    it("returns 400 when a part number of the die is inactive", async () => {
        await PartNumber.update({ isActive: false }, { where: { id: 1 } })
        const res = await preview()

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "die_missing_part_numbers", msg: "Die is missing part numbers", path: "dieId" }
        ])
    })

    it("returns 400 when the goal would not fit an integer", async () => {
        // 50 t in strokes of 10 × 0.1 × 10 mm: 636,942,675 strokes, × 4 pieces × 98%
        await SteelCoil.update(
            { weightKg: 50000, grossWeightKg: grossWeight(10, 0.1, 10), scrapPercent: 2 },
            { where: { folio: 9054 } }
        )
        await Die.update({ piecesPerStroke: 4 }, { where: { id: 2 } })
        const res = await preview({ dieId: 2 })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "goal_too_big",
                msg: "The coil gives more pieces than an order can record",
                path: "coilFolio"
            }
        ])
    })
})

describe("POST /api/orders", () => {
    it("creates an open order and puts its coil in process", async () => {
        const res = await createOrder()

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            number: 9973,
            status: "open",
            inactiveReason: null,
            orderDate: "2026-12-02",
            lot: "3360719054",
            shift: 1,
            coilSequence: 0,
            subfolio: "9054.0",
            startWeightKg: 1000,
            grossWeightKg: 1.69658125,
            scrapPercent: 2,
            strokes: 589,
            coil: { folio: 9054, status: "in_process" },
            die: { name: "TRP-CO-ALB-3004-LR" },
            press: { number: 7 }
        })
        expect(
            res.body.data.parts.map((part: { position: string; goalPieces: number }) => [
                part.position,
                part.goalPieces
            ])
        ).toEqual([
            ["left", 577],
            ["right", 577]
        ])
        expect(await coilStatus(9054)).toBe("in_process")
    })

    it("keeps the coil's gross weight and scrap even if the coil changes later", async () => {
        await createOrder()
        await SteelCoil.update({ scrapPercent: 5 }, { where: { folio: 9054 } })

        const res = await request(server).get("/api/orders/1")

        expect(res.body.data.scrapPercent).toBe(2)
        expect(res.body.data.parts[0].goalPieces).toBe(577)
    })

    it("returns 409 when the number already exists", async () => {
        await createOrder()
        const res = await createOrder({ coilFolio: 9055 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "number_taken", msg: "Number already exists", path: "number" }
        ])
        expect(await coilStatus(9055)).toBe("available")
    })

    it("returns 409 when the coil is in an open order, and saves nothing", async () => {
        await createOrder()
        const res = await createOrder({ number: 9974 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "coil_in_open_order",
                msg: "Coil is in an open order",
                path: "coilFolio",
                details: { orderId: 1, orderNumber: 9973 }
            }
        ])
        expect(await ProductionOrder.count()).toBe(1)
        expect(await ProductionOrderPart.count()).toBe(2)
    })

    it.each([
        ["consumed", "coil_consumed"],
        ["inactive", "coil_inactive"]
    ] as const)("returns 409 when the coil is %s", async (status, code) => {
        await SteelCoil.update({ status }, { where: { folio: 9054 } })
        const res = await createOrder()

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([expect.objectContaining({ code, path: "coilFolio" })])
    })

    it("only lets a coil go back to the die it ran on", async () => {
        await createOrder()
        await ProductionOrder.update({ status: "closed" }, { where: { id: 1 } })
        await SteelCoil.update({ status: "partial" }, { where: { folio: 9054 } })

        const other = await createOrder({ number: 9974, dieId: 2 })
        expect(other.status).toBe(409)
        expect(other.body.errors).toEqual([
            {
                code: "coil_of_another_die",
                msg: "Coil ran on another die",
                path: "coilFolio",
                details: { dieId: 1, dieName: "TRP-CO-ALB-3004-LR" }
            }
        ])

        const same = await createOrder({ number: 9974 })
        expect(same.status).toBe(201)
        expect(same.body.data.subfolio).toBe("9054.1")
        expect(same.body.data.coil.status).toBe("in_process")
    })

    it.each([
        [{ number: undefined }, "Number is required", "number"],
        [{ number: "9973" }, "Number must be a whole number from 1", "number"],
        [{ number: 0 }, "Number must be a whole number from 1", "number"],
        [{ dieId: undefined }, "Die is required", "dieId"],
        [{ pressId: 1.5 }, "Press must be a valid id", "pressId"],
        [{ shift: 3 }, "Shift must be 1 or 2", "shift"],
        [{ shift: "1" }, "Shift must be 1 or 2", "shift"],
        [{ coilFolio: undefined }, "Coil folio is required", "coilFolio"],
        [{ coilFolio: -1 }, "Coil folio must be a whole number from 1", "coilFolio"]
    ])("returns 400 for %j", async (changes, msg, path) => {
        const res = await createOrder(changes)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ code: "invalid_value", msg, path }])
    })
})

describe("PATCH /api/orders/:id/deactivate", () => {
    const deactivate = (id: number, reason: unknown = "Se capturó dos veces") =>
        request(server).patch(`/api/orders/${id}/deactivate`).send({ reason })

    it("deactivates an open order and gives its coil back", async () => {
        await createOrder()
        const res = await deactivate(1)

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            status: "inactive",
            inactiveReason: "Se capturó dos veces",
            coil: { status: "available" }
        })
        expect(await coilStatus(9054)).toBe("available")
    })

    it("does not give the subfolio of an inactive order again", async () => {
        await createOrder()
        await deactivate(1)
        const res = await createOrder({ number: 9974, dieId: 2 })

        expect(res.status).toBe(201)
        expect(res.body.data.subfolio).toBe("9054.1")
    })

    it("leaves the coil partial when an earlier order used it", async () => {
        await createOrder()
        await ProductionOrder.update({ status: "closed" }, { where: { id: 1 } })
        await SteelCoil.update({ status: "partial" }, { where: { folio: 9054 } })
        await createOrder({ number: 9974 })

        await deactivate(2)

        expect(await coilStatus(9054)).toBe("partial")
    })

    it("returns 409 for a closed order", async () => {
        await createOrder()
        await ProductionOrder.update({ status: "closed" }, { where: { id: 1 } })
        const res = await deactivate(1)

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "closed_order_stays", msg: "A closed order cannot be deactivated" }
        ])
    })

    it("returns 409 when it is already inactive", async () => {
        await createOrder()
        await deactivate(1)
        const res = await deactivate(1)

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "order_already_inactive", msg: "Order is already inactive" }
        ])
    })

    it("returns 400 without a reason", async () => {
        await createOrder()
        const res = await deactivate(1, "  ")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Reason cannot be empty", path: "reason" }
        ])
    })

    it("returns 404 when the order does not exist", async () => {
        const res = await deactivate(99)

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "order_not_found", msg: "Order not found" }])
    })
})

describe("GET /api/orders/number/:number", () => {
    const byNumber = (number: number | string) =>
        request(server).get(`/api/orders/number/${number}`)

    it("says a number is free", async () => {
        const res = await byNumber(9973)

        expect(res.status).toBe(200)
        expect(res.body.data).toEqual({ number: 9973, order: null })
    })

    it("gives the order that has the number", async () => {
        await createOrder()
        const res = await byNumber(9973)

        expect(res.status).toBe(200)
        expect(res.body.data).toEqual({
            number: 9973,
            order: { id: 1, number: 9973, status: "open", subfolio: "9054.0", pressNumber: 7 }
        })
    })

    it("counts a deactivated order, whose number cannot be used again", async () => {
        await createOrder()
        await request(server).patch("/api/orders/1/deactivate").send({ reason: "Equivocada" })
        const res = await byNumber(9973)

        expect(res.body.data.order).toMatchObject({ number: 9973, status: "inactive" })
    })

    it.each(["abc", "0", "2147483648", "99.5"])("returns 400 for %s", async (number) => {
        const res = await byNumber(number)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Number must be a whole number from 1", path: "number" }
        ])
    })
})

describe("GET /api/orders/coil/:folio", () => {
    it("says a coil can go in a new order, and with what", async () => {
        const res = await request(server).get("/api/orders/coil/9054")

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            coil: { folio: 9054, status: "available", material: { code: "AC-CMAL3004LR" } },
            usable: true,
            problem: null,
            coilSequence: 0,
            subfolio: "9054.0",
            startWeightKg: 1000,
            strokes: 589
        })
    })

    it("says why a coil cannot", async () => {
        await createOrder()
        const res = await request(server).get("/api/orders/coil/9054")

        expect(res.body.data).toMatchObject({
            usable: false,
            problem: {
                code: "coil_in_open_order",
                msg: "Coil is in an open order",
                details: { orderNumber: 9973 }
            }
        })
    })

    it("checks the die only when it is given", async () => {
        await createOrder()
        await ProductionOrder.update({ status: "closed" }, { where: { id: 1 } })
        await SteelCoil.update({ status: "partial" }, { where: { folio: 9054 } })

        const any = await request(server).get("/api/orders/coil/9054")
        const other = await request(server).get("/api/orders/coil/9054?dieId=2")

        expect(any.body.data.usable).toBe(true)
        expect(other.body.data.problem).toMatchObject({
            code: "coil_of_another_die",
            msg: "Coil ran on another die"
        })
    })

    it("returns 404 when no coil has that folio", async () => {
        const res = await request(server).get("/api/orders/coil/1")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "coil_not_found", msg: "Coil not found" }])
    })

    it("returns 400 for a folio that is not a number", async () => {
        const res = await request(server).get("/api/orders/coil/abc")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Folio must be a whole number from 1", path: "folio" }
        ])
    })
})

describe("GET /api/orders/coils", () => {
    const options = async (query = "") => {
        const res = await request(server).get(`/api/orders/coils${query}`)
        return res.body.data.map((coil: { folio: number }) => coil.folio)
    }

    it("suggests the coils an order can take, the newest folio first", async () => {
        const res = await request(server).get("/api/orders/coils")

        expect(res.status).toBe(200)
        expect(res.body.data).toEqual([
            {
                id: 2,
                folio: 9055,
                status: "available",
                startWeightKg: 1000,
                material: { id: 1, code: "AC-CMAL3004LR" },
                otherMaterial: false
            },
            {
                id: 1,
                folio: 9054,
                status: "available",
                startWeightKg: 1000,
                material: { id: 1, code: "AC-CMAL3004LR" },
                otherMaterial: false
            }
        ])
    })

    it("matches the start of the folio, in folio order", async () => {
        expect(await options("?search=905")).toEqual([9054, 9055])
        expect(await options("?search=9055")).toEqual([9055])
        expect(await options("?search=05")).toEqual([])
    })

    it("matches part of the material's code, ignoring case", async () => {
        expect(await options("?search=cmal30")).toEqual([9054, 9055])
    })

    it("takes % and _ as themselves", async () => {
        expect(await options("?search=%25")).toEqual([])
        expect(await options("?search=_")).toEqual([])
    })

    it("leaves out coils in process, consumed or inactive", async () => {
        await createOrder()
        expect(await options()).toEqual([9055])

        await SteelCoil.update({ status: "consumed" }, { where: { folio: 9055 } })
        expect(await options()).toEqual([])
    })

    it("with a die, leaves out a coil that ran on another die", async () => {
        await createOrder()
        await ProductionOrder.update({ status: "closed" }, { where: { id: 1 } })
        await SteelCoil.update({ status: "partial" }, { where: { folio: 9054 } })

        expect(await options()).toEqual([9055, 9054])
        expect(await options("?dieId=1")).toEqual([9055, 9054])
        expect(await options("?dieId=2")).toEqual([9055])
    })

    it("does not count an inactive order as running on its die", async () => {
        await createOrder()
        await request(server).patch("/api/orders/1/deactivate").send({ reason: "Error" })

        expect(await options("?dieId=2")).toEqual([9055, 9054])
    })

    it("suggests 10 coils at most", async () => {
        for (let folio = 9100; folio < 9112; folio++) {
            await SteelCoil.create({
                folio,
                materialId: 1,
                invoice: "F-1",
                coilNumber: "R-1",
                weightKg: 1000,
                widthMm: 475,
                thicknessMm: 1.75,
                feedMm: 260,
                grossWeightKg: grossWeight(475, 1.75, 260)
            })
        }

        expect(await options()).toHaveLength(10)
        expect(await options("?search=91")).toEqual([
            9100, 9101, 9102, 9103, 9104, 9105, 9106, 9107, 9108, 9109
        ])
    })

    it("returns 400 for a die that is not an id", async () => {
        const res = await request(server).get("/api/orders/coils?dieId=abc")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Die must be a valid id", path: "dieId" }
        ])
    })
})

describe("GET /api/orders", () => {
    // 9973 (id 1) open on coil 9054, press 7, shift 1.
    // 9980 (id 2) on coil 9055 was deactivated, and 9981 (id 3) took the coil again: press 4,
    // shift 2, subfolio 9055.1. Both on the same lot
    beforeEach(async () => {
        await createOrder()
        await createOrder({ number: 9980, coilFolio: 9055, pressId: 1, shift: 2 })
        await request(server).patch("/api/orders/2/deactivate").send({ reason: "Error" })
        await createOrder({ number: 9981, coilFolio: 9055, pressId: 1, shift: 2 })
    })

    const numbers = async (query = "") => {
        const res = await request(server).get(`/api/orders?${query}`)
        return res.body.data.map((order: { number: number }) => order.number)
    }

    it("lists the orders that count, the newest number first", async () => {
        const res = await request(server).get("/api/orders")

        expect(res.status).toBe(200)
        expect(res.body.data.map((order: { number: number }) => order.number)).toEqual([9981, 9973])
        expect(res.body.data[0]).toMatchObject({
            subfolio: "9055.1",
            coil: { folio: 9055 },
            die: { name: "TRP-CO-ALB-3004-LR" },
            press: { number: 4 }
        })
        expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 })
    })

    it("leaves inactive orders out unless they are asked for", async () => {
        expect(await numbers()).not.toContain(9980)
        expect(await numbers("status=inactive")).toEqual([9980])
    })

    it("gives the last page for a page past it", async () => {
        const res = await request(server).get("/api/orders?page=5&limit=1")

        expect(res.body.data.map((order: { number: number }) => order.number)).toEqual([9973])
        expect(res.body.meta).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 })
    })

    it("filters by status", async () => {
        await ProductionOrder.update({ status: "closed" }, { where: { id: 1 } })

        expect(await numbers("status=open")).toEqual([9981])
        expect(await numbers("status=closed")).toEqual([9973])
    })

    it("filters by press", async () => {
        expect(await numbers("pressId=1")).toEqual([9981])
        expect(await numbers("pressId=2")).toEqual([9973])
        expect(await numbers("pressId=3")).toEqual([])
        expect(await numbers("pressId=1&status=inactive")).toEqual([9980])
    })

    it("filters by the plant day the order was created on, both days included", async () => {
        await ProductionOrder.update({ orderDate: "2026-11-28" }, { where: { id: 3 } })

        expect(await numbers("dateFrom=2026-12-01")).toEqual([9973])
        expect(await numbers("dateTo=2026-11-30")).toEqual([9981])
        expect(await numbers("dateFrom=2026-11-28&dateTo=2026-11-28")).toEqual([9981])
        expect(await numbers("dateFrom=2026-11-28&dateTo=2026-12-02")).toEqual([9981, 9973])
    })

    it.each([
        ["pressId=abc", "Press must be a valid id", "pressId"],
        ["dateFrom=2026-02-30", "dateFrom must be a date as YYYY-MM-DD", "dateFrom"],
        ["dateTo=02/12/2026", "dateTo must be a date as YYYY-MM-DD", "dateTo"],
        ["dateFrom=2026-12-02&dateTo=2026-12-01", "dateTo cannot be before dateFrom", "dateTo"]
    ])("returns 400 for %s", async (query, msg, path) => {
        const res = await request(server).get(`/api/orders?${query}`)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ code: "invalid_value", msg, path }])
    })

    it.each([
        ["9981", [9981]],
        ["9980", []],
        ["3360429055", [9981]],
        ["9054", [9973]],
        ["99", [9981, 9973]]
    ])("finds %s by number, lot or coil folio", async (search, expected) => {
        expect(await numbers(`search=${search}`)).toEqual(expected)
    })

    it("returns 400 for an unknown status", async () => {
        const res = await request(server).get("/api/orders?status=draft")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "invalid_value",
                msg: "Status must be one of: open, closed, inactive",
                path: "status"
            }
        ])
    })
})

describe("GET /api/orders/:id", () => {
    it("returns the order with its coil, die, press and part numbers", async () => {
        await createOrder()
        const res = await request(server).get("/api/orders/1")

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ number: 9973, subfolio: "9054.0" })
        expect(res.body.data.parts).toHaveLength(2)
    })

    it("returns 404 when the order does not exist", async () => {
        const res = await request(server).get("/api/orders/99")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "order_not_found", msg: "Order not found" }])
    })
})

describe("coils in orders", () => {
    it("cannot deactivate a coil that is in an open order", async () => {
        await createOrder()
        const res = await request(server)
            .patch("/api/coils/1/deactivate")
            .send({ reason: "Dañado" })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "coil_in_process_stays", msg: "A coil in process cannot be deactivated" }
        ])
    })
})

describe("hours of an order", () => {
    // Order 1 makes its left part number (order part 1) and its right one (order part 2)
    beforeEach(async () => {
        await createOrder()
    })

    const parts = (left: number[] = [480, 6], right: number[] = [478, 8]) => [
        { orderPartId: 1, pieces: left[0], scrapPieces: left[1] },
        { orderPartId: 2, pieces: right[0], scrapPieces: right[1] }
    ]
    const capture = (body: object, orderId = 1) =>
        request(server)
            .post(`/api/orders/${orderId}/hours`)
            .send({ hour: 7, shift: 1, parts: parts(), ...body })
    const correct = (hourId: number, body: object) =>
        request(server)
            .put(`/api/orders/1/hours/${hourId}`)
            .send({ hour: 7, shift: 1, parts: parts(), ...body })
    const hoursOf = async () => (await request(server).get("/api/orders/1")).body.data.hours

    it("captures an hour with what each part number gave", async () => {
        const res = await capture({})

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            orderId: 1,
            hour: 7,
            shift: 1,
            parts: [
                { orderPartId: 1, pieces: 480, scrapPieces: 6 },
                { orderPartId: 2, pieces: 478, scrapPieces: 8 }
            ]
        })
    })

    it("takes only the fields of each part, when capturing and when correcting", async () => {
        const extra = parts().map((part, i) => ({ ...part, id: 5000 + i, createdAt: "2000-01-01" }))
        const captured = await capture({ parts: extra })
        const corrected = await correct(1, { parts: extra })

        expect(captured.body.data.parts.map((part: { id: number }) => part.id)).toEqual([1, 2])
        expect(corrected.status).toBe(200)
        expect(corrected.body.data.parts.map((part: { id: number }) => part.id)).toEqual([3, 4])
    })

    it("takes an hour with 0 pieces, for a stop", async () => {
        const res = await capture({ parts: parts([0, 0], [0, 0]) })

        expect(res.status).toBe(201)
    })

    it("takes any hour with either shift", async () => {
        const res = await capture({ hour: 3, shift: 1 })

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({ hour: 3, shift: 1 })
    })

    it("brings the hours in the order's detail, in the plant's day from 7:00", async () => {
        for (const hour of [0, 23, 7, 15, 6]) {
            await capture({ hour, shift: hour >= 7 && hour < 15 ? 1 : 2 })
        }

        const hours = await hoursOf()
        expect(hours.map((row: { hour: number }) => row.hour)).toEqual([7, 15, 23, 0, 6])
        expect(hours[0].parts).toHaveLength(2)
    })

    it("does not list the hours with the orders", async () => {
        await capture({})
        const res = await request(server).get("/api/orders")

        expect(res.body.data[0].hours).toBeUndefined()
    })

    it("returns 409 when the order already has that hour", async () => {
        await capture({})
        const res = await capture({ shift: 2 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "hour_taken", msg: "The order already has that hour", path: "hour" }
        ])
    })

    it.each([
        ["leaves a part number out", [{ orderPartId: 1, pieces: 1, scrapPieces: 0 }]],
        [
            "repeats one",
            [
                { orderPartId: 1, pieces: 1, scrapPieces: 0 },
                { orderPartId: 1, pieces: 1, scrapPieces: 0 }
            ]
        ],
        [
            "brings one of another order",
            [
                { orderPartId: 1, pieces: 1, scrapPieces: 0 },
                { orderPartId: 99, pieces: 1, scrapPieces: 0 }
            ]
        ]
    ])("returns 400 when the hour %s", async (_, wrongParts) => {
        const res = await capture({ parts: wrongParts })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "wrong_parts",
                msg: "Parts must be the order's part numbers, each once",
                path: "parts"
            }
        ])
        expect(await hoursOf()).toEqual([])
    })

    it.each([
        [{ hour: 24 }, "Hour must be a whole number from 0 to 23", "hour"],
        [{ hour: "7" }, "Hour must be a whole number from 0 to 23", "hour"],
        [{ hour: undefined }, "Hour is required", "hour"],
        [{ shift: 3 }, "Shift must be 1 or 2", "shift"],
        [{ parts: [] }, "Parts must be a list of the order's part numbers", "parts"],
        [
            { parts: parts([-1, 0]) },
            "Pieces must be a whole number from 0 to 1,000,000",
            "parts[0].pieces"
        ],
        [
            { parts: parts([1, 1_000_001]) },
            "Scrap pieces must be a whole number from 0 to 1,000,000",
            "parts[0].scrapPieces"
        ],
        [
            { parts: parts([1.5, 0]) },
            "Pieces must be a whole number from 0 to 1,000,000",
            "parts[0].pieces"
        ]
    ])("returns 400 for %j", async (body, msg, path) => {
        const res = await capture(body)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ code: "invalid_value", msg, path }])
    })

    it("corrects an hour: its hour, shift and numbers", async () => {
        await capture({})
        const res = await correct(1, { hour: 8, shift: 2, parts: parts([500, 2], [499, 3]) })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            hour: 8,
            shift: 2,
            parts: [
                { orderPartId: 1, pieces: 500, scrapPieces: 2 },
                { orderPartId: 2, pieces: 499, scrapPieces: 3 }
            ]
        })
        expect(await hoursOf()).toHaveLength(1)
    })

    it("returns 409 when a correction takes an hour already captured", async () => {
        await capture({})
        await capture({ hour: 8 })
        const res = await correct(2, { hour: 7 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "hour_taken", msg: "The order already has that hour", path: "hour" }
        ])
    })

    it("takes an hour out", async () => {
        await capture({})
        const res = await request(server).delete("/api/orders/1/hours/1")

        expect(res.status).toBe(204)
        expect(await hoursOf()).toEqual([])
    })

    it("returns 404 for an hour that is not the order's", async () => {
        await capture({})
        await createOrder({ number: 9974, coilFolio: 9055 })
        const res = await request(server).delete("/api/orders/2/hours/1")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "hour_not_found", msg: "Hour not found" }])
    })

    it.each([["closed"], ["inactive"]] as const)(
        "keeps the hours of a %s order fixed",
        async (status) => {
            await capture({})
            await ProductionOrder.update({ status }, { where: { id: 1 } })
            const error = [
                { code: "order_hours_fixed", msg: "Hours change only while the order is open" }
            ]

            const added = await capture({ hour: 8 })
            const corrected = await correct(1, { hour: 9 })
            const deleted = await request(server).delete("/api/orders/1/hours/1")

            expect([added.status, corrected.status, deleted.status]).toEqual([409, 409, 409])
            expect(added.body.errors).toEqual(error)
            expect(corrected.body.errors).toEqual(error)
            expect(deleted.body.errors).toEqual(error)
            expect(await hoursOf()).toHaveLength(1)
        }
    )

    it("returns 404 when the order does not exist", async () => {
        const res = await capture({}, 99)

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "order_not_found", msg: "Order not found" }])
    })
})

describe("PATCH /api/orders/:id/close", () => {
    // Order 1 starts with the whole coil 9054: 1000 kg, 1.69658125 kg per stroke. Its hour at
    // 7:00 gives 486 pieces and scrap per side: 486 strokes, 824.54 kg of steel
    beforeEach(async () => {
        await createOrder()
    })

    const captureHour = (orderId = 1, hour = 7) =>
        request(server)
            .post(`/api/orders/${orderId}/hours`)
            .send({
                hour,
                shift: 1,
                parts: [
                    { orderPartId: orderId * 2 - 1, pieces: 480, scrapPieces: 6 },
                    { orderPartId: orderId * 2, pieces: 478, scrapPieces: 8 }
                ]
            })
    const close = (body: object, orderId = 1) =>
        request(server).patch(`/api/orders/${orderId}/close`).send(body)
    const leftSteel = { tipsAndTailsKg: 20.5, steelFinished: false, leftoverKg: 150.25 }

    it("closes an order with steel left: the coil is partial", async () => {
        await captureHour()
        const res = await close(leftSteel)

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            status: "closed",
            tipsAndTailsKg: 20.5,
            steelFinished: false,
            leftoverKg: 150.25,
            closedAt: "2026-12-02T15:00:00.000Z",
            strokesUsed: 486,
            steelUsedKg: 824.54,
            coil: { status: "partial" }
        })
        expect(res.body.data.hours).toHaveLength(1)
        expect(await coilStatus(9054)).toBe("partial")
    })

    it("starts the coil's next order with the leftover", async () => {
        await captureHour()
        await close(leftSteel)

        const coil = await request(server).get("/api/orders/coil/9054")
        const options = await request(server).get("/api/orders/coils?search=9054")
        const res = await createOrder({ number: 9974 })

        // 150.25 kg ÷ 1.69658125 kg = 88.6 strokes
        expect(coil.body.data).toMatchObject({ subfolio: "9054.1", startWeightKg: 150.25 })
        expect(options.body.data[0]).toMatchObject({ folio: 9054, startWeightKg: 150.25 })
        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            subfolio: "9054.1",
            startWeightKg: 150.25,
            strokes: 88
        })
    })

    it("keeps the leftover when the next order is deactivated", async () => {
        await captureHour()
        await close(leftSteel)
        await createOrder({ number: 9974 })
        await request(server).patch("/api/orders/2/deactivate").send({ reason: "Por error" })

        const res = await request(server).get("/api/orders/coil/9054")

        expect(await coilStatus(9054)).toBe("partial")
        expect(res.body.data).toMatchObject({ subfolio: "9054.2", startWeightKg: 150.25 })
    })

    it("closes an order whose steel ran out: the coil is consumed", async () => {
        await captureHour()
        const res = await close({ tipsAndTailsKg: 12, steelFinished: true })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            status: "closed",
            steelFinished: true,
            leftoverKg: null
        })
        expect(await coilStatus(9054)).toBe("consumed")

        const next = await createOrder({ number: 9974 })
        expect(next.status).toBe(409)
        expect(next.body.errors[0]).toMatchObject({
            code: "coil_consumed",
            msg: "Coil is consumed",
            path: "coilFolio"
        })
    })

    it.each([
        ["left out", {}],
        ["null", { tipsAndTailsKg: null }]
    ])("takes tips and tails %s: the paper often leaves them blank", async (_, tips) => {
        await captureHour()
        const res = await close({ steelFinished: false, leftoverKg: 150.25, ...tips })

        expect(res.status).toBe(200)
        expect(res.body.data.tipsAndTailsKg).toBeNull()
    })

    it("keeps the hours fixed once closed", async () => {
        await captureHour()
        await close(leftSteel)
        const res = await captureHour(1, 8)

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "order_hours_fixed", msg: "Hours change only while the order is open" }
        ])
    })

    it("brings the strokes and steel used in the detail, not in the list", async () => {
        await captureHour()
        const detail = await request(server).get("/api/orders/1")
        const list = await request(server).get("/api/orders")

        expect(detail.body.data).toMatchObject({ strokesUsed: 486, steelUsedKg: 824.54 })
        expect(list.body.data[0].strokesUsed).toBeUndefined()
    })

    it("returns 409 for an order without hours", async () => {
        const res = await close(leftSteel)

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "order_without_hours", msg: "An order needs at least one hour to close" }
        ])
        expect(await coilStatus(9054)).toBe("in_process")
    })

    it.each([
        ["closed", async () => close(leftSteel)],
        [
            "inactive",
            async () => request(server).patch("/api/orders/1/deactivate").send({ reason: "Error" })
        ]
    ])("returns 409 for an order that is already %s", async (_, before) => {
        await captureHour()
        await before()
        const res = await close(leftSteel)

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "order_not_open", msg: "Only an open order can be closed" }
        ])
    })

    it.each<[string, object, string, string]>([
        [
            "without steelFinished",
            { leftoverKg: 150 },
            "Steel finished is required",
            "steelFinished"
        ],
        [
            "steelFinished as text",
            { steelFinished: "false", leftoverKg: 150 },
            "Steel finished must be true or false",
            "steelFinished"
        ],
        [
            "no leftover when the steel is left",
            { steelFinished: false },
            "Leftover is required when the steel is not finished",
            "leftoverKg"
        ],
        [
            "a leftover when the steel ran out",
            { steelFinished: true, leftoverKg: 150 },
            "Leftover goes only when the steel is not finished",
            "leftoverKg"
        ],
        ...[0, -1, "150", 150.255, 50000.01].map((leftoverKg): [string, object, string, string] => [
            `a leftover of ${JSON.stringify(leftoverKg)}`,
            { steelFinished: false, leftoverKg },
            "Leftover must be a number over 0 up to 50000, with up to 2 decimals",
            "leftoverKg"
        ]),
        ...[0, -5, "20", 1.005].map((tipsAndTailsKg): [string, object, string, string] => [
            `tips and tails of ${JSON.stringify(tipsAndTailsKg)}`,
            { steelFinished: true, tipsAndTailsKg },
            "Tips and tails must be a number over 0 up to 50000, with up to 2 decimals",
            "tipsAndTailsKg"
        ])
    ])("returns 400 for %s", async (_, body, msg, path) => {
        await captureHour()
        const res = await close(body)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([expect.objectContaining({ msg, path })])
        expect(await coilStatus(9054)).toBe("in_process")
    })

    it.each([
        [
            "a leftover of the whole start weight",
            { steelFinished: false, leftoverKg: 1000 },
            "leftover_too_heavy",
            "leftoverKg"
        ],
        [
            "tips and tails of the whole start weight",
            { steelFinished: true, tipsAndTailsKg: 1000 },
            "tips_too_heavy",
            "tipsAndTailsKg"
        ],
        [
            "tips, tails and leftover over the start weight",
            { steelFinished: false, tipsAndTailsKg: 600, leftoverKg: 400.01 },
            "closing_too_heavy",
            "leftoverKg"
        ]
    ])("returns 400 for %s", async (_, body, code, path) => {
        await captureHour()
        const res = await close(body)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([expect.objectContaining({ code, path })])
    })

    it("closes once when several closings come at the same time", async () => {
        await captureHour()
        const results = await Promise.all(
            [true, false, true, false, true].map((steelFinished) =>
                close(steelFinished ? { steelFinished } : leftSteel)
            )
        )

        expect(results.map((res) => res.status).sort()).toEqual([200, 409, 409, 409, 409])
        const winner = results.find((res) => res.status === 200)!.body.data
        expect(await coilStatus(9054)).toBe(winner.steelFinished ? "consumed" : "partial")
    })

    it("never leaves an order both closed and inactive", async () => {
        await captureHour()
        const [closing, deactivation] = await Promise.all([
            close(leftSteel),
            request(server).patch("/api/orders/1/deactivate").send({ reason: "A la vez" })
        ])
        const order = (await request(server).get("/api/orders/1")).body.data

        expect([closing.status, deactivation.status].sort()).toEqual([200, 409])
        if (order.status === "closed") {
            expect(await coilStatus(9054)).toBe("partial")
        } else {
            expect(order).toMatchObject({
                status: "inactive",
                steelFinished: null,
                leftoverKg: null
            })
            expect(await coilStatus(9054)).toBe("available")
        }
    })

    it.each([
        ["captured", () => captureHour(1, 8)],
        ["deleted", () => request(server).delete("/api/orders/1/hours/1")],
        [
            "corrected",
            () =>
                request(server)
                    .put("/api/orders/1/hours/1")
                    .send({
                        hour: 9,
                        shift: 1,
                        parts: [
                            { orderPartId: 1, pieces: 1, scrapPieces: 0 },
                            { orderPartId: 2, pieces: 1, scrapPieces: 0 }
                        ]
                    })
        ]
    ])("refuses an hour %s after the closing took the order", async (_, write) => {
        await captureHour()
        await close(leftSteel)
        const res = await write()

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "order_hours_fixed", msg: "Hours change only while the order is open" }
        ])
    })

    it("returns 404 when the order does not exist", async () => {
        const res = await close(leftSteel, 99)

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "order_not_found", msg: "Order not found" }])
    })
})

describe("GET /api/coils with what their orders say", () => {
    // Coil 9054: 1000 kg. Order 1 runs on press 7; its hour gives 486 pieces and scrap per side
    const captureHour = () =>
        request(server)
            .post("/api/orders/1/hours")
            .send({
                hour: 7,
                shift: 1,
                parts: [
                    { orderPartId: 1, pieces: 480, scrapPieces: 6 },
                    { orderPartId: 2, pieces: 478, scrapPieces: 8 }
                ]
            })
    const closeOrder = (body: object) => request(server).patch("/api/orders/1/close").send(body)
    const coilInList = async (folio: number) => {
        const res = await request(server).get("/api/coils")
        return res.body.data.find((coil: { folio: number }) => coil.folio === folio)
    }

    it("gives an available coil its whole weight, with no orders", async () => {
        expect(await coilInList(9054)).toMatchObject({
            status: "available",
            availableKg: 1000,
            orderCount: 0,
            openOrder: null
        })
    })

    it("says the press of the open order, with no weight yet", async () => {
        await createOrder()

        expect(await coilInList(9054)).toMatchObject({
            status: "in_process",
            availableKg: null,
            orderCount: 1,
            openOrder: { id: 1, number: 9973, pressNumber: 7 }
        })
    })

    it("gives a partial coil the leftover its last order weighed", async () => {
        await createOrder()
        await captureHour()
        await closeOrder({ steelFinished: false, leftoverKg: 150.25 })

        expect(await coilInList(9054)).toMatchObject({
            status: "partial",
            availableKg: 150.25,
            orderCount: 1,
            openOrder: null
        })
    })

    it("counts the closed orders with the open one", async () => {
        await createOrder()
        await captureHour()
        await closeOrder({ steelFinished: false, leftoverKg: 150.25 })
        await createOrder({ number: 9974 })

        expect(await coilInList(9054)).toMatchObject({
            availableKg: null,
            orderCount: 2,
            openOrder: { id: 2, number: 9974 }
        })
    })

    it("gives a consumed coil nothing", async () => {
        await createOrder()
        await captureHour()
        await closeOrder({ steelFinished: true })

        expect(await coilInList(9054)).toMatchObject({
            status: "consumed",
            availableKg: 0,
            orderCount: 1
        })
    })

    it("does not count a deactivated order", async () => {
        await createOrder()
        await request(server).patch("/api/orders/1/deactivate").send({ reason: "Por error" })

        expect(await coilInList(9054)).toMatchObject({
            status: "available",
            availableKg: 1000,
            orderCount: 0,
            openOrder: null
        })
    })

    it("gives an inactive coil no weight", async () => {
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Duplicado" })

        expect(await coilInList(9054)).toMatchObject({
            status: "inactive",
            availableKg: null,
            orderCount: 0
        })
    })
})

describe("GET /api/coils/:id with its consumptions", () => {
    // Coil 9054 (id 1): 1000 kg at 1.69658125 kg per stroke, 2% scrap. Order 1 runs on press 7
    // with die 1 (LR); its hour gives 486 pieces and scrap per side: 486 strokes, 824.54 kg
    const captureHour = (orderId = 1) =>
        request(server)
            .post(`/api/orders/${orderId}/hours`)
            .send({
                hour: 7,
                shift: 1,
                parts: [
                    { orderPartId: orderId * 2 - 1, pieces: 480, scrapPieces: 6 },
                    { orderPartId: orderId * 2, pieces: 478, scrapPieces: 8 }
                ]
            })
    const close = (orderId: number, body: object) =>
        request(server).patch(`/api/orders/${orderId}/close`).send(body)
    const detail = async () => (await request(server).get("/api/coils/1")).body.data
    const events = (log: { event: string; order?: { subfolio: string } }[]) =>
        log.map((entry) => `${entry.event}${entry.order ? ` ${entry.order.subfolio}` : ""}`)

    it("has no consumptions before its first order, and no die when its material has none", async () => {
        const coil = await detail()

        expect(coil).toMatchObject({ availableKg: 1000, orderCount: 0, openOrder: null })
        expect(coil.consumptions).toEqual([])
        expect(coil.nextOrder).toEqual({
            subfolio: "9054.0",
            startWeightKg: 1000,
            strokes: 589,
            die: null,
            dieFrom: null,
            parts: []
        })
        expect(coil.log).toEqual([
            { at: expect.any(String), event: "registered", by: null, weightKg: 1000 }
        ])
    })

    it("brings a closed consumption with its difference, and a deactivated one in grey", async () => {
        await createOrder()
        await captureHour()
        await close(1, { tipsAndTailsKg: 20.5, steelFinished: false, leftoverKg: 150.25 })
        await createOrder({ number: 9974 })
        await request(server).patch("/api/orders/2/deactivate").send({ reason: "Rollo equivocado" })

        const coil = await detail()

        // 1000 − 824.54 − 20.5 − 150.25 = 4.71
        expect(coil.consumptions).toEqual([
            expect.objectContaining({
                id: 1,
                number: 9973,
                subfolio: "9054.0",
                lot: "3360719054",
                pressNumber: 7,
                status: "closed",
                startWeightKg: 1000,
                strokesUsed: 486,
                steelUsedKg: 824.54,
                tipsAndTailsKg: 20.5,
                steelFinished: false,
                leftoverKg: 150.25,
                differenceKg: 4.71
            }),
            expect.objectContaining({
                id: 2,
                subfolio: "9054.1",
                status: "inactive",
                strokesUsed: null,
                steelUsedKg: null,
                differenceKg: null,
                inactiveReason: "Rollo equivocado"
            })
        ])
    })

    it("counts the tips and tails in the difference when they were not recorded", async () => {
        await createOrder()
        await captureHour()
        await close(1, { steelFinished: false, leftoverKg: 150.25 })

        // 1000 − 824.54 − 150.25 = 25.21
        expect((await detail()).consumptions[0]).toMatchObject({
            tipsAndTailsKg: null,
            differenceKg: 25.21
        })
    })

    it("gives the next order the leftover and the die of its orders", async () => {
        await createOrder()
        await captureHour()
        await close(1, { steelFinished: false, leftoverKg: 150.25 })
        await createOrder({ number: 9974 })
        await request(server).patch("/api/orders/2/deactivate").send({ reason: "Rollo equivocado" })

        // 150.25 kg ÷ 1.69658125 = 88 strokes; 88 × 1 × 98% = 86 pieces per side
        expect((await detail()).nextOrder).toEqual({
            subfolio: "9054.2",
            startWeightKg: 150.25,
            strokes: 88,
            die: { id: 1, name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 },
            dieFrom: "orders",
            parts: [
                {
                    position: "left",
                    piecesPerStroke: 1,
                    goalPieces: 86,
                    partNumber: { id: 2, code: "ESB3004I-AA", name: "Izq" }
                },
                {
                    position: "right",
                    piecesPerStroke: 1,
                    goalPieces: 86,
                    partNumber: { id: 1, code: "ESB3004D-AA", name: "Der" }
                }
            ]
        })
    })

    it("brings the open order's progress, and no next order while it runs", async () => {
        await createOrder()
        await captureHour()
        const coil = await detail()

        expect(coil).toMatchObject({
            availableKg: null,
            openOrder: { number: 9973, pressNumber: 7 }
        })
        expect(coil.consumptions[0]).toMatchObject({
            status: "open",
            strokesUsed: 486,
            steelUsedKg: 824.54,
            leftoverKg: null,
            differenceKg: null
        })
        expect(coil.nextOrder).toBeNull()
    })

    it("has no next order once consumed", async () => {
        await createOrder()
        await captureHour()
        await close(1, { steelFinished: true })

        const coil = await detail()
        expect(coil).toMatchObject({ status: "consumed", availableKg: 0, nextOrder: null })
    })

    it("logs the orders newest first, with the status each left the coil in", async () => {
        await createOrder()
        await captureHour()
        await close(1, { tipsAndTailsKg: 20.5, steelFinished: false, leftoverKg: 150.25 })
        await createOrder({ number: 9974 })
        await request(server).patch("/api/orders/2/deactivate").send({ reason: "Rollo equivocado" })

        const { log } = await detail()
        expect(events(log)).toEqual([
            "orderDeactivated 9054.1",
            "orderCreated 9054.1",
            "orderClosed 9054.0",
            "orderCreated 9054.0",
            "registered"
        ])
        expect(log[0]).toMatchObject({ reason: "Rollo equivocado", coilStatus: "partial" })
        expect(log[1]).toMatchObject({ startWeightKg: 150.25, coilStatus: "in_process" })
        expect(log[2]).toMatchObject({
            order: { id: 1, number: 9973 },
            steelFinished: false,
            leftoverKg: 150.25,
            coilStatus: "partial"
        })
    })

    it("logs a deactivated first order as leaving the coil available", async () => {
        await createOrder()
        await request(server).patch("/api/orders/1/deactivate").send({ reason: "Por error" })

        const { log } = await detail()
        expect(log[0]).toMatchObject({ event: "orderDeactivated", coilStatus: "available" })
    })

    it("logs the coil's own deactivation, and gives it no next order", async () => {
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Duplicado" })

        const coil = await detail()
        expect(events(coil.log)).toEqual(["coilDeactivated", "registered"])
        expect(coil.log[0]).toMatchObject({ reason: "Duplicado" })
        expect(coil.nextOrder).toBeNull()
    })
})

describe("PUT /api/coils/:id once it has orders", () => {
    // Coil 9054 (id 1) as it was registered: 1000 kg, 475 × 1.75 × 260 mm, 2% scrap
    const asRegistered = {
        folio: 9054,
        materialId: 1,
        invoice: "F-12345",
        coilNumber: "R-7788",
        weightKg: 1000,
        widthMm: 475,
        thicknessMm: 1.75,
        scrapPercent: 2,
        notes: null
    }
    const edit = (changes: object) =>
        request(server)
            .put("/api/coils/1")
            .send({ ...asRegistered, ...changes })

    it("still corrects everything but the feed before its first order", async () => {
        const res = await edit({ weightKg: 1100, scrapPercent: 1.5 })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ weightKg: 1100, scrapPercent: 1.5 })
    })

    it("corrects the invoice, coil number and notes of a coil with an order", async () => {
        await createOrder()
        const res = await edit({ invoice: "F-99999", coilNumber: "R-1", notes: "Etiqueta rota" })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            invoice: "F-99999",
            coilNumber: "R-1",
            notes: "Etiqueta rota",
            weightKg: 1000
        })
    })

    it("refuses to change what its orders copied, field by field", async () => {
        await createOrder()
        await Material.create({ code: "AC-OTRO" })
        const res = await edit({
            folio: 9999,
            materialId: 2,
            weightKg: 1100,
            widthMm: 480,
            thicknessMm: 2,
            scrapPercent: 3
        })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual(
            ["folio", "materialId", "weightKg", "widthMm", "thicknessMm", "scrapPercent"].map(
                (path) => ({
                    code: "coil_data_fixed",
                    msg: "Cannot change once the coil has orders",
                    path
                })
            )
        )
        expect((await SteelCoil.findByPk(1))!.weightKg).toBe(1000)
    })

    it("keeps the lock once the order closes", async () => {
        await createOrder()
        await request(server)
            .post("/api/orders/1/hours")
            .send({
                hour: 7,
                shift: 1,
                parts: [
                    { orderPartId: 1, pieces: 100, scrapPieces: 0 },
                    { orderPartId: 2, pieces: 100, scrapPieces: 0 }
                ]
            })
        await request(server)
            .patch("/api/orders/1/close")
            .send({ steelFinished: false, leftoverKg: 800 })
        const res = await edit({ weightKg: 1100 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "coil_data_fixed",
                msg: "Cannot change once the coil has orders",
                path: "weightKg"
            }
        ])
    })

    it("does not lock a coil whose only order was deactivated", async () => {
        await createOrder()
        await request(server).patch("/api/orders/1/deactivate").send({ reason: "Rollo mal pesado" })
        const res = await edit({ weightKg: 1100 })

        expect(res.status).toBe(200)
        expect(res.body.data.weightKg).toBe(1100)
    })
})

describe("PATCH /api/coils/:id/deactivate while an order takes the coil", () => {
    // Holds the coil as an order that is being created does, until the request waits for it
    async function whileTaken(send: () => Promise<Response>) {
        let answer!: Promise<Response>
        await db.transaction(async (transaction) => {
            const coil = await SteelCoil.findByPk(1, {
                transaction,
                lock: transaction.LOCK.UPDATE,
                rejectOnEmpty: true
            })
            await coil.update({ status: "in_process" }, { transaction })
            answer = send()
            await new Promise((resolve) => setTimeout(resolve, 300))
        })
        return answer
    }

    it("refuses when the order took it meanwhile", async () => {
        const res = await whileTaken(async () =>
            request(server).patch("/api/coils/1/deactivate").send({ reason: "A la vez" })
        )

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "coil_in_process_stays", msg: "A coil in process cannot be deactivated" }
        ])
        expect(await coilStatus(9054)).toBe("in_process")
    })

    it("reactivates once when two ask at the same time", async () => {
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Golpeado" })
        await ChangeLog.truncate()
        const results = await Promise.all(
            [1, 2, 3].map(() => request(server).patch("/api/coils/1/reactivate"))
        )

        expect(results.map((res) => res.status).sort()).toEqual([200, 409, 409])
        expect(await ChangeLog.count({ where: { action: "reactivated" } })).toBe(1)
    })
})

describe("PATCH /api/coils/:id/reactivate after its orders", () => {
    it("brings a coil a closed order used back as partial", async () => {
        await createOrder()
        await request(server)
            .post("/api/orders/1/hours")
            .send({
                hour: 7,
                shift: 1,
                parts: [
                    { orderPartId: 1, pieces: 100, scrapPieces: 0 },
                    { orderPartId: 2, pieces: 100, scrapPieces: 0 }
                ]
            })
        await request(server)
            .patch("/api/orders/1/close")
            .send({ steelFinished: false, leftoverKg: 800 })
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Golpeado" })

        const res = await request(server).patch("/api/coils/1/reactivate")

        expect(res.status).toBe(200)
        expect(res.body.data.status).toBe("partial")
    })

    it("brings a coil with only a deactivated order back as available", async () => {
        await createOrder()
        await request(server).patch("/api/orders/1/deactivate").send({ reason: "Por error" })
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Duplicado" })

        const res = await request(server).patch("/api/coils/1/reactivate")

        expect(res.body.data.status).toBe("available")
    })
})

describe("coil of another material than the die's", () => {
    const authorized = {
        coilFolio: 9056,
        otherMaterialReason: "  No hay rollos del 3004  "
    }
    const lookup = (folio: number, dieId?: number) =>
        request(server).get(`/api/orders/coil/${folio}${dieId ? `?dieId=${dieId}` : ""}`)

    beforeEach(async () => {
        const other = await Material.create({ code: "AC-CMAL0203LR" })
        await SteelCoil.create({
            folio: 9056,
            materialId: other.id,
            invoice: "F-12345",
            coilNumber: "R-7789",
            weightKg: 1000,
            widthMm: 475,
            thicknessMm: 1.75,
            feedMm: 260,
            grossWeightKg: grossWeight(475, 1.75, 260)
        })
        await Die.update({ materialId: 1 }, { where: { id: 1 } })
        await Die.update({ materialId: other.id }, { where: { id: 2 } })
    })

    it("says so when a coil is checked with a die of another material", async () => {
        const other = await lookup(9056, 1)
        const same = await lookup(9054, 1)
        const noDie = await lookup(9056)

        expect(other.body.data).toMatchObject({
            usable: true,
            otherMaterial: {
                dieMaterial: { id: 1, code: "AC-CMAL3004LR" },
                coilMaterial: { id: 2, code: "AC-CMAL0203LR" },
                coilMaterialDie: { id: 2, name: "TRP-TI-P42-104-C2" }
            }
        })
        expect(same.body.data.otherMaterial).toBeNull()
        expect(noDie.body.data.otherMaterial).toBeNull()
    })

    it("asks nothing when the die has no material yet", async () => {
        await Die.update({ materialId: null }, { where: { id: 1 } })
        const res = await lookup(9056, 1)

        expect(res.body.data.otherMaterial).toBeNull()
    })

    it("shows it in the preview", async () => {
        const res = await preview({ coilFolio: 9056 })

        expect(res.status).toBe(200)
        expect(res.body.data.otherMaterial).toMatchObject({
            dieMaterial: { code: "AC-CMAL3004LR" },
            coilMaterial: { code: "AC-CMAL0203LR" }
        })
    })

    it("returns 400 without why, and creates nothing", async () => {
        const res = await createOrder({ coilFolio: 9056, otherMaterialReason: "  " })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "reason_needed",
                msg: "Reason is required for a coil of another material",
                path: "otherMaterialReason"
            }
        ])
        expect(await ProductionOrder.count()).toBe(0)
        expect(await coilStatus(9056)).toBe("available")
    })

    it("is authorized by who creates the order, if their role can, with why trimmed", async () => {
        const res = await createOrder(authorized)
        const detail = await request(server).get("/api/orders/1")

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            otherMaterialAuthorizedBy: "Laura Vega",
            otherMaterialReason: "No hay rollos del 3004"
        })
        expect(detail.body.data).toMatchObject({
            otherMaterialAuthorizedBy: "Laura Vega",
            die: { material: { id: 1, code: "AC-CMAL3004LR" } },
            coil: { material: { code: "AC-CMAL0203LR" } }
        })
    })

    it("leaves the authorization out when the coil is of the die's material", async () => {
        const res = await createOrder({ ...authorized, coilFolio: 9054 })

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            otherMaterialAuthorizedBy: null,
            otherMaterialReason: null
        })
    })

    it("returns 400 for an authorization too long", async () => {
        const res = await createOrder({ ...authorized, otherMaterialReason: "x".repeat(256) })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "invalid_value",
                msg: "Reason must be up to 255 characters",
                path: "otherMaterialReason"
            }
        ])
    })

    it("does not ask again for a coil that already ran on this die", async () => {
        await createOrder(authorized)
        await ProductionOrder.update(
            { status: "closed", steelFinished: false, leftoverKg: 500 },
            { where: { id: 1 } }
        )
        await SteelCoil.update({ status: "partial" }, { where: { folio: 9056 } })

        const check = await lookup(9056, 1)
        const res = await createOrder({ number: 9974, coilFolio: 9056 })

        expect(check.body.data.otherMaterial).toBeNull()
        expect(res.status).toBe(201)
        expect(res.body.data.otherMaterialAuthorizedBy).toBeNull()
    })

    describe("when who creates the order cannot authorize it", () => {
        const signed = { ...authorized, authorizerUsername: " MARÍA ", authorizerSecret: "2580" }
        let maria: User

        // Laura creates orders, and only that. María can authorize
        beforeEach(async () => {
            await ChangeLog.truncate()
            await Role.update({ permissions: ["manage_orders"] }, { where: { name: "Líder" } })
            const jefe = await Role.create({ name: "Jefe", permissions: ["authorize_material"] })
            maria = await User.create({
                username: "maria",
                name: "María López",
                roleId: jefe.id,
                secretHash: await hashSecret("2580"),
                mustChangeSecret: false
            })
        })

        afterEach(async () => {
            await ChangeLog.truncate()
            await User.destroy({ where: { username: "maria" } })
            await Role.destroy({ where: { name: "Jefe" } })
            await Role.update({ permissions: [...PERMISSIONS] }, { where: { name: "Líder" } })
        })

        it("asks for the username and PIN of who authorizes it", async () => {
            const res = await createOrder(authorized)

            expect(res.status).toBe(400)
            expect(res.body.errors.map((error: { path: string }) => error.path)).toEqual([
                "authorizerUsername",
                "authorizerSecret"
            ])
        })

        it("creates it as theirs, with the authorization as of who gave it", async () => {
            const res = await createOrder(signed)
            const log = await ChangeLog.findAll({ where: { entity: "order" }, order: ["id"] })

            expect(res.status).toBe(201)
            expect(res.body.data.otherMaterialAuthorizedBy).toBe("María López")
            expect(log.map(({ userId, action }) => [userId, action])).toEqual([
                [1, "created"],
                [maria.id, "material_authorized"]
            ])
            expect(log[1].changes).toContainEqual({
                field: "reason",
                from: null,
                to: "No hay rollos del 3004"
            })
            expect(JSON.stringify(log)).not.toContain("2580")
            // Authorizing is not signing in
            expect((await maria.reload()).lastLoginAt).toBeNull()
            expect((await request(server).get("/api/auth/me")).body.data.name).toBe("Laura Vega")
        })

        it("turns down a wrong PIN without closing the session, and counts it", async () => {
            for (let i = 0; i < MAX_ATTEMPTS; i++) {
                const res = await createOrder({ ...signed, authorizerSecret: "9999" })
                expect(res.status).toBe(400)
                expect(res.body.errors).toEqual([
                    {
                        code: "wrong_credentials",
                        msg: "Wrong user or PIN",
                        path: "authorizerSecret"
                    }
                ])
            }
            const res = await createOrder(signed)

            expect(res.status).toBe(429)
            expect(res.body.waitSeconds).toBeGreaterThan(4 * 60)
            expect(await ProductionOrder.count()).toBe(0)
            expect(await coilStatus(9056)).toBe("available")
        })

        it("turns down somebody whose role cannot, with a temporary PIN or inactive", async () => {
            const path = async () => {
                const res = await createOrder(signed)
                expect(res.status).toBe(400)
                return res.body.errors[0].path
            }
            await Role.update({ permissions: ["manage_orders"] }, { where: { name: "Jefe" } })
            expect(await path()).toBe("authorizerUsername")

            await Role.update({ permissions: ["authorize_material"] }, { where: { name: "Jefe" } })
            await maria.update({ mustChangeSecret: true })
            expect(await path()).toBe("authorizerSecret")

            await maria.update({ mustChangeSecret: false, isActive: false })
            expect(await path()).toBe("authorizerSecret")
            expect(await ProductionOrder.count()).toBe(0)
        })

        it("asks nothing for a coil of the die's material, and tries no PIN", async () => {
            const res = await createOrder({
                ...signed,
                coilFolio: 9054,
                authorizerSecret: "9999"
            })

            expect(res.status).toBe(201)
            expect(res.body.data.otherMaterialAuthorizedBy).toBeNull()
            expect((await maria.reload()).failedAttempts).toBe(0)
        })
    })

    it("suggests the coils of the die's material first, and marks the others", async () => {
        const res = await request(server).get("/api/orders/coils?dieId=1")

        expect(
            res.body.data.map((coil: { folio: number; otherMaterial: boolean }) => [
                coil.folio,
                coil.otherMaterial
            ])
        ).toEqual([
            [9055, false],
            [9054, false],
            [9056, true]
        ])
    })

    it("puts the authorization in the coil's log", async () => {
        await createOrder(authorized)
        const coil = await request(server).get("/api/coils/3")

        expect(coil.body.data.log[0]).toMatchObject({
            event: "orderCreated",
            otherMaterial: {
                dieName: "TRP-CO-ALB-3004-LR",
                authorizedBy: "Laura Vega",
                reason: "No hay rollos del 3004"
            }
        })
    })

    it("gives a coil that has not run the die of its material", async () => {
        const coil = await request(server).get("/api/coils/1")

        // 589 strokes × 1 × 98% = 577 pieces per side
        expect(coil.body.data.nextOrder).toMatchObject({
            subfolio: "9054.0",
            die: { id: 1, name: "TRP-CO-ALB-3004-LR" },
            dieFrom: "material",
            parts: [
                { position: "left", goalPieces: 577, partNumber: { code: "ESB3004I-AA" } },
                { position: "right", goalPieces: 577, partNumber: { code: "ESB3004D-AA" } }
            ]
        })
    })
})

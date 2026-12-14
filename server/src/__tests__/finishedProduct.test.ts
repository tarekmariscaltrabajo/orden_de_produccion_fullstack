import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import SteelCoil, { grossWeight } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import PartNumber from "../models/PartNumber.model"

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

// Part numbers: ESB3004D-AA (1, right) and ESB3004I-AA (2, left) of die 1; T15-DC-0104 (3);
// 308009504000 (4). Order 1 makes 1 and 2: order part 1 is the left one, 2 the right one
const captureHour = (hour = 7, left = [480, 6], right = [478, 8]) =>
    request(server)
        .post("/api/orders/1/hours")
        .send({
            hour,
            shift: 1,
            parts: [
                { orderPartId: 1, pieces: left[0], scrapPieces: left[1] },
                { orderPartId: 2, pieces: right[0], scrapPieces: right[1] }
            ]
        })
const closeOrder = () =>
    request(server).patch("/api/orders/1/close").send({ steelFinished: false, leftoverKg: 100 })
const detail = async (id: number) =>
    (await request(server).get(`/api/finished-products/${id}`)).body.data
const exit = (id: number, body: object) =>
    request(server)
        .post(`/api/finished-products/${id}/exits`)
        .send({ quantity: 100, day: "2026-12-02", reference: "Remisión R-4521", ...body })
const adjust = (id: number, body: object) =>
    request(server)
        .post(`/api/finished-products/${id}/adjustments`)
        .send({ quantity: 1200, day: "2026-12-01", reason: "Conteo inicial", ...body })

describe("finished product of a closed order", () => {
    it("enters the good pieces of each part number when the order closes", async () => {
        await createOrder()
        await captureHour(7)
        await captureHour(8, [400, 2], [399, 3])
        await closeOrder()

        const left = await detail(2)
        const right = await detail(1)
        expect(left).toMatchObject({ code: "ESB3004I-AA", stockPieces: 880 })
        expect(right).toMatchObject({ stockPieces: 877 })
        expect(left.movements).toEqual([
            expect.objectContaining({
                kind: "production",
                quantity: 880,
                day: "2026-12-02",
                order: { id: 1, number: 9973, subfolio: "9054.0" },
                stockAfter: 880
            })
        ])
    })

    it("does not count an open order, but says what it carries", async () => {
        await createOrder()
        await captureHour()

        expect(await detail(2)).toMatchObject({
            stockPieces: 0,
            openOrders: [{ id: 1, number: 9973, pieces: 480 }],
            movements: []
        })
    })

    it("enters nothing for an order that made no good pieces", async () => {
        await createOrder()
        await captureHour(7, [0, 0], [0, 0])
        await closeOrder()

        expect((await detail(2)).movements).toEqual([])
    })
})

describe("POST /api/finished-products/:id/exits and adjustments", () => {
    beforeEach(async () => {
        await createOrder()
        await captureHour()
        await closeOrder()
    })

    it("takes an exit out of the stock, and keeps the stock it left", async () => {
        const res = await exit(2, { quantity: 300 })

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            kind: "exit",
            quantity: -300,
            reference: "Remisión R-4521",
            stockAfter: 180
        })
        expect((await detail(2)).totals).toEqual({ production: 480, exits: 300, adjustments: 0 })
    })

    it("returns 409 for an exit of more than the stock", async () => {
        const res = await exit(2, { quantity: 481 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "not_enough_stock",
                msg: "Not enough stock",
                path: "quantity",
                details: { stockPieces: 480 }
            }
        ])
    })

    it("takes the whole stock out, to 0", async () => {
        const res = await exit(2, { quantity: 480 })

        expect(res.body.data.stockAfter).toBe(0)
    })

    it("adjusts the stock up and down, and lists newest first with the stock each left", async () => {
        await adjust(2, {})
        await adjust(2, { quantity: -5, reason: "Conteo físico: faltaban 5" })

        const { stockPieces, totals, movements } = await detail(2)
        expect(stockPieces).toBe(1675)
        expect(totals).toEqual({ production: 480, exits: 0, adjustments: 1195 })
        // By day: the counts of 1 December come before the order that closed on the 2nd
        expect(
            movements.map((m: { kind: string; quantity: number; stockAfter: number }) => [
                m.kind,
                m.quantity,
                m.stockAfter
            ])
        ).toEqual([
            ["production", 480, 1675],
            ["adjustment", -5, 1195],
            ["adjustment", 1200, 1200]
        ])
        expect(movements[1]).toMatchObject({ reason: "Conteo físico: faltaban 5", reference: null })
    })

    it("returns 409 for an adjustment that leaves the stock below 0", async () => {
        const res = await adjust(2, { quantity: -481 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "stock_below_zero",
                msg: "The stock cannot go below 0",
                path: "quantity",
                details: { stockPieces: 480 }
            }
        ])
    })

    it("lets only one of two exits at once take the same pieces", async () => {
        const results = await Promise.all([exit(2, { quantity: 300 }), exit(2, { quantity: 300 })])

        expect(results.map((res) => res.status).sort()).toEqual([201, 409])
        expect((await detail(2)).stockPieces).toBe(180)
    })

    it.each<[string, object, string, string]>([
        [
            "a quantity of 0",
            { quantity: 0 },
            "Quantity must be a whole number from 1 to 10000000",
            "quantity"
        ],
        [
            "a negative quantity",
            { quantity: -5 },
            "Quantity must be a whole number from 1 to 10000000",
            "quantity"
        ],
        [
            "a quantity as text",
            { quantity: "5" },
            "Quantity must be a whole number from 1 to 10000000",
            "quantity"
        ],
        [
            "a quantity with decimals",
            { quantity: 1.5 },
            "Quantity must be a whole number from 1 to 10000000",
            "quantity"
        ],
        ["no reference", { reference: undefined }, "Reference is required", "reference"],
        ["an empty reference", { reference: "  " }, "Reference cannot be empty", "reference"],
        ["a day ahead", { day: "2026-12-03" }, "Day cannot be in the future", "day"],
        [
            "a day that does not exist",
            { day: "2026-02-30" },
            "Day must be a date as YYYY-MM-DD",
            "day"
        ]
    ])("returns 400 for an exit with %s", async (_, body, msg, path) => {
        const res = await exit(2, body)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([expect.objectContaining({ msg, path })])
    })

    it("tells a day ahead apart from other wrong values", async () => {
        const ahead = await exit(2, { day: "2026-12-03" })
        const wrong = await exit(2, { day: "2026-02-30" })

        expect(ahead.body.errors[0].code).toBe("day_in_future")
        expect(wrong.body.errors[0].code).toBe("invalid_value")
    })

    it.each<[string, object, string, string]>([
        [
            "a quantity of 0",
            { quantity: 0 },
            "Quantity must be a whole number from -10000000 to 10000000, not 0",
            "quantity"
        ],
        ["no reason", { reason: undefined }, "Reason is required", "reason"]
    ])("returns 400 for an adjustment with %s", async (_, body, msg, path) => {
        const res = await adjust(2, body)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([expect.objectContaining({ msg, path })])
    })

    it("returns 404 when the part number does not exist", async () => {
        const res = await exit(99, {})

        expect(res.status).toBe(404)
    })
})

describe("GET /api/finished-products", () => {
    const list = async (query = "") =>
        (await request(server).get(`/api/finished-products${query}`)).body
    const codes = (body: { data: { code: string }[] }) => body.data.map((row) => row.code)

    it("lists the part numbers with their stock, what open orders carry and the last movement", async () => {
        await createOrder()
        await captureHour()
        await closeOrder()
        await createOrder({ number: 9974, dieId: 2, coilFolio: 9055 })
        await request(server)
            .post("/api/orders/2/hours")
            .send({ hour: 7, shift: 1, parts: [{ orderPartId: 3, pieces: 900, scrapPieces: 4 }] })

        const { data } = await list()
        expect(data.find((row: { code: string }) => row.code === "ESB3004I-AA")).toMatchObject({
            stockPieces: 480,
            openPieces: 0,
            lastMovement: { kind: "production", quantity: 480, order: { number: 9973 } }
        })
        expect(data.find((row: { code: string }) => row.code === "T15-DC-0104")).toMatchObject({
            stockPieces: 0,
            openPieces: 900,
            lastMovement: null
        })
    })

    it("filters by stock and searches by code or name", async () => {
        await createOrder()
        await captureHour()
        await closeOrder()

        expect(codes(await list("?stock=with"))).toEqual(["ESB3004D-AA", "ESB3004I-AA"])
        expect(codes(await list("?stock=without"))).toEqual(["308009504000", "T15-DC-0104"])
        expect(codes(await list("?search=centro"))).toEqual(["T15-DC-0104"])
    })

    it("leaves inactive part numbers out unless asked for", async () => {
        await PartNumber.update({ isActive: false }, { where: { code: "308009504000" } })

        expect(codes(await list())).not.toContain("308009504000")
        expect(codes(await list("?includeInactive=true"))).toContain("308009504000")
    })

    it("gives the last page for a page past it", async () => {
        const body = await list("?page=9&limit=3")

        expect(codes(body)).toEqual(["T15-DC-0104"])
        expect(body.meta).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2 })
    })

    it("returns 400 for an unknown stock filter", async () => {
        const res = await request(server).get("/api/finished-products?stock=some")

        expect(res.status).toBe(400)
    })
})

describe("part numbers with finished product", () => {
    it("shows the stock in the catalog list", async () => {
        await createOrder()
        await captureHour()
        await closeOrder()
        const res = await request(server).get("/api/part-numbers")

        expect(
            res.body.data.find((row: { code: string }) => row.code === "ESB3004I-AA")
        ).toMatchObject({
            stockPieces: 480
        })
    })

    it("keeps the code of a part number once it is in an order, but not the rest", async () => {
        await createOrder()
        const changed = await request(server)
            .put("/api/part-numbers/2")
            .send({ code: "ESB3004I-BB", name: "Izq", isActive: true })
        const renamed = await request(server)
            .put("/api/part-numbers/2")
            .send({ code: "ESB3004I-AA", name: "Izquierda", isActive: true })

        expect(changed.status).toBe(409)
        expect(changed.body.errors).toEqual([
            {
                code: "part_number_code_fixed",
                msg: "The code cannot change once the part number is in orders",
                path: "code"
            }
        ])
        expect(renamed.status).toBe(200)
        expect(renamed.body.data.name).toBe("Izquierda")
    })

    it("still changes the code of a part number in no order", async () => {
        const res = await request(server)
            .put("/api/part-numbers/3")
            .send({ code: "T15-DC-0105", name: "Centro", isActive: true })

        expect(res.status).toBe(200)
    })
})

import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import Supplier from "../models/Supplier.model"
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
// supplier Ternium (1); presses 4 (1) and 7 (2); die 1 LR on press 7 with ESB3004D-AA (1,
// right) and ESB3004I-AA (2, left); coils 9054 (1) and 9055 (2) of Ternium on invoice F-12345,
// and 9056 (3) without supplier on f-12345.
// Coil 9054 runs three orders, all with lot 3360719054: 9973 (1, closed), 9054 (2,
// deactivated) and 9980 (3, open). Their order parts: 1 and 2, 3 and 4, 5 and 6; the left one
// first
beforeEach(async () => {
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Supplier.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    await PartNumber.truncate({ cascade: true, restartIdentity: true })
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })

    const material = await Material.create({ code: "AC-CMAL3004LR" })
    const supplier = await Supplier.create({ name: "Ternium" })
    await Press.create({ number: 4 })
    const press7 = await Press.create({ number: 7 })
    const lr = await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 })
    await lr.$set("presses", [press7])
    await PartNumber.create({ code: "ESB3004D-AA", name: "Der", dieId: lr.id, position: "right" })
    await PartNumber.create({ code: "ESB3004I-AA", name: "Izq", dieId: lr.id, position: "left" })

    for (const [folio, supplierId, invoice] of [
        [9054, supplier.id, "F-12345"],
        [9055, supplier.id, "F-12345"],
        [9056, null, "f-12345"]
    ] as const) {
        await SteelCoil.create({
            folio,
            materialId: material.id,
            supplierId,
            invoice,
            coilNumber: "R-7788",
            weightKg: 1000,
            widthMm: 475,
            thicknessMm: 1.75,
            feedMm: 260,
            grossWeightKg: grossWeight(475, 1.75, 260)
        })
    }

    const order = (number: number) =>
        request(server)
            .post("/api/orders")
            .send({ number, dieId: 1, pressId: 2, shift: 1, coilFolio: 9054 })
    const hour = (orderId: number, hour: number, left: number[], right: number[]) =>
        request(server)
            .post(`/api/orders/${orderId}/hours`)
            .send({
                hour,
                shift: 1,
                parts: [
                    { orderPartId: orderId * 2 - 1, pieces: left[0], scrapPieces: left[1] },
                    { orderPartId: orderId * 2, pieces: right[0], scrapPieces: right[1] }
                ]
            })

    await order(9973)
    await hour(1, 7, [480, 6], [478, 8])
    await request(server)
        .patch("/api/orders/1/close")
        .send({ steelFinished: false, leftoverKg: 100 })
    await order(9054)
    await request(server).patch("/api/orders/2/deactivate").send({ reason: "Se capturó dos veces" })
    await order(9980)
    await hour(3, 8, [40, 1], [39, 2])
})

const search = (q: string) => request(server).get("/api/traceability/search").query({ q })

const summary = (id: number, number: number, subfolio: string, status: string) => ({
    id,
    number,
    subfolio,
    lot: "3360719054",
    status,
    pressNumber: 7
})

describe("GET /api/traceability/search", () => {
    it("gives both things a number matches: a coil's folio and an order's number", async () => {
        const res = await search("9054")

        expect(res.status).toBe(200)
        expect(res.body.data).toEqual([
            {
                kind: "coil",
                coil: expect.objectContaining({
                    id: 1,
                    folio: 9054,
                    material: expect.objectContaining({ code: "AC-CMAL3004LR" })
                })
            },
            { kind: "order", order: summary(2, 9054, "9054.1", "inactive") }
        ])
    })

    it("finds the order of a subfolio", async () => {
        const res = await search(" 9054.2 ")
        expect(res.body.data).toEqual([
            { kind: "subfolio", order: summary(3, 9980, "9054.2", "open") }
        ])
    })

    it("finds every order of a lot", async () => {
        const res = await search("3360719054")
        expect(res.body.data).toEqual([
            { kind: "lot", order: summary(2, 9054, "9054.1", "inactive") },
            { kind: "lot", order: summary(1, 9973, "9054.0", "closed") },
            { kind: "lot", order: summary(3, 9980, "9054.2", "open") }
        ])
    })

    it("finds an invoice without minding capitals, once for each supplier", async () => {
        const res = await search("f-12345")
        expect(res.body.data).toEqual([
            {
                kind: "invoice",
                invoice: "F-12345",
                supplier: { id: 1, name: "Ternium", isActive: true },
                coilCount: 2
            },
            { kind: "invoice", invoice: "f-12345", supplier: null, coilCount: 1 }
        ])
    })

    it("finds a part number by its code", async () => {
        const res = await search("esb3004i-aa")
        expect(res.body.data).toEqual([
            {
                kind: "partNumber",
                partNumber: { id: 2, code: "ESB3004I-AA", name: "Izq", isActive: true }
            }
        ])
    })

    it("gives nothing when nothing matches, also for numbers too big for a folio", async () => {
        for (const q of ["9999", "99999999999", "9054.9", "nada"]) {
            const res = await search(q)
            expect(res.status).toBe(200)
            expect(res.body.data).toEqual([])
        }
    })

    it("returns 400 without something to look for", async () => {
        for (const q of ["", "   ", "x".repeat(51)]) {
            const res = await search(q)
            expect(res.status).toBe(400)
            expect(res.body.errors[0].path).toBe("q")
        }
    })
})

describe("GET /api/traceability/suggest", () => {
    const suggest = (q: string) => request(server).get("/api/traceability/suggest").query({ q })
    const labels = (data: TraceMatchLike[]) =>
        data.map((match) => [
            match.kind,
            match.coil?.folio ??
                (match.kind === "subfolio"
                    ? match.order?.subfolio
                    : match.kind === "lot"
                      ? match.order?.number
                      : match.order?.number) ??
                match.invoice ??
                match.partNumber?.code
        ])

    it("suggests the folios and order numbers that start like the text", async () => {
        const res = await suggest("905")

        expect(res.status).toBe(200)
        expect(labels(res.body.data)).toEqual([
            ["coil", 9056],
            ["coil", 9055],
            ["coil", 9054],
            ["order", 9054]
        ])
    })

    it("suggests the subfolios of a folio", async () => {
        const res = await suggest("9054.")
        expect(labels(res.body.data)).toEqual([
            ["subfolio", "9054.0"],
            ["subfolio", "9054.1"],
            ["subfolio", "9054.2"]
        ])
    })

    it("suggests the lots that start like the text, the newest orders first", async () => {
        const res = await suggest("336")
        expect(labels(res.body.data)).toEqual([
            ["lot", 9980],
            ["lot", 9054],
            ["lot", 9973]
        ])
    })

    it("suggests the invoices with part of the text, once for each supplier", async () => {
        const res = await suggest("12345")
        expect(res.body.data).toHaveLength(2)
        expect(res.body.data).toEqual(
            expect.arrayContaining([
                {
                    kind: "invoice",
                    invoice: "F-12345",
                    supplier: { id: 1, name: "Ternium", isActive: true },
                    coilCount: 2
                },
                { kind: "invoice", invoice: "f-12345", supplier: null, coilCount: 1 }
            ])
        )
    })

    it("suggests the part numbers by part of their code or name", async () => {
        const byCode = await suggest("3004i")
        const byName = await suggest("izq")
        expect(labels(byCode.body.data)).toEqual([["partNumber", "ESB3004I-AA"]])
        expect(labels(byName.body.data)).toEqual([["partNumber", "ESB3004I-AA"]])
    })

    it("takes % and _ as themselves, and suggests nothing when nothing starts like it", async () => {
        for (const q of ["%", "_", "zzz"]) {
            const res = await suggest(q)
            expect(res.body.data).toEqual([])
        }
    })

    it("returns 400 without something to look for", async () => {
        const res = await suggest(" ")
        expect(res.status).toBe(400)
    })
})

type TraceMatchLike = {
    kind: string
    coil?: { folio: number }
    order?: { number: number; subfolio: string }
    invoice?: string
    partNumber?: { code: string }
}

const parts = (left: object, right: object) => [
    expect.objectContaining({
        position: "left",
        partNumber: { id: 2, code: "ESB3004I-AA", name: "Izq" },
        ...left
    }),
    expect.objectContaining({
        position: "right",
        partNumber: { id: 1, code: "ESB3004D-AA", name: "Der" },
        ...right
    })
]

describe("GET /api/traceability/orders/:id", () => {
    it("gives the chain of an order: supplier and invoice, coil, the order and what it made", async () => {
        const res = await request(server).get("/api/traceability/orders/1")

        expect(res.status).toBe(200)
        const { coil, order, parts: made, coilOrders } = res.body.data
        expect(coil).toMatchObject({
            id: 1,
            folio: 9054,
            invoice: "F-12345",
            invoiceCoilCount: 2,
            supplier: { name: "Ternium" },
            material: { code: "AC-CMAL3004LR" }
        })
        expect(order).toMatchObject({
            ...summary(1, 9973, "9054.0", "closed"),
            shift: 1,
            orderDate: "2026-12-02",
            startWeightKg: 1000,
            die: { name: "TRP-CO-ALB-3004-LR" }
        })
        expect(made).toEqual(
            parts(
                { pieces: 480, scrapPieces: 6, enteredPieces: 480, enteredDay: "2026-12-02" },
                { pieces: 478, scrapPieces: 8, enteredPieces: 478, enteredDay: "2026-12-02" }
            )
        )
        expect(coilOrders.map((o: { number: number }) => o.number)).toEqual([9973, 9054, 9980])
    })

    it("shows an open order with what it has captured, which has not entered yet", async () => {
        const res = await request(server).get("/api/traceability/orders/3")
        expect(res.body.data.parts).toEqual(
            parts(
                { pieces: 40, scrapPieces: 1, enteredPieces: null, enteredDay: null },
                { pieces: 39, scrapPieces: 2, enteredPieces: null, enteredDay: null }
            )
        )
    })

    it("returns 404 for an order that does not exist", async () => {
        const res = await request(server).get("/api/traceability/orders/99")
        expect(res.status).toBe(404)
        expect(res.body.errors[0].msg).toBe("Order not found")
    })
})

describe("GET /api/traceability/coils/:id", () => {
    it("gives each subfolio of a coil with what it made, the deactivated one too", async () => {
        const res = await request(server).get("/api/traceability/coils/1")

        expect(res.status).toBe(200)
        expect(res.body.data.coil).toMatchObject({ folio: 9054, status: "in_process" })
        const [first, deactivated, open] = res.body.data.orders
        expect(first).toMatchObject(summary(1, 9973, "9054.0", "closed"))
        expect(deactivated).toMatchObject({
            ...summary(2, 9054, "9054.1", "inactive"),
            inactiveReason: "Se capturó dos veces",
            parts: parts({ pieces: 0, enteredPieces: null }, { pieces: 0, enteredPieces: null })
        })
        expect(open).toMatchObject({ number: 9980, startWeightKg: 100 })
    })

    it("gives a coil without orders and without supplier", async () => {
        const res = await request(server).get("/api/traceability/coils/3")
        expect(res.body.data).toMatchObject({
            coil: { folio: 9056, supplier: null, invoiceCoilCount: 1 },
            orders: []
        })
    })

    it("returns 404 for a coil that does not exist", async () => {
        const res = await request(server).get("/api/traceability/coils/99")
        expect(res.status).toBe(404)
    })
})

describe("GET /api/traceability/part-numbers/:id", () => {
    it("gives the orders it came out of: the open one first, without the deactivated one", async () => {
        const res = await request(server).get("/api/traceability/part-numbers/2")

        expect(res.status).toBe(200)
        expect(res.body.data.partNumber).toEqual({ id: 2, code: "ESB3004I-AA", name: "Izq" })
        expect(res.body.data.orders).toEqual([
            expect.objectContaining({
                pieces: 40,
                enteredPieces: null,
                order: expect.objectContaining({
                    ...summary(3, 9980, "9054.2", "open"),
                    closedAt: null,
                    coil: { id: 1, folio: 9054 }
                })
            }),
            expect.objectContaining({
                pieces: 480,
                enteredPieces: 480,
                enteredDay: "2026-12-02",
                order: expect.objectContaining({ number: 9973 })
            })
        ])
        expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 })
    })

    it("goes by pages", async () => {
        const res = await request(server).get("/api/traceability/part-numbers/2?limit=1&page=2")
        expect(
            res.body.data.orders.map((o: { order: { number: number } }) => o.order.number)
        ).toEqual([9973])
    })

    it("returns 404 for a part number that does not exist", async () => {
        const res = await request(server).get("/api/traceability/part-numbers/99")
        expect(res.status).toBe(404)
    })
})

describe("GET /api/traceability/invoices", () => {
    it("gives the coils of an invoice of every supplier, with their orders", async () => {
        const res = await request(server).get("/api/traceability/invoices?invoice=F-12345")

        expect(res.status).toBe(200)
        expect(
            res.body.data.map((c: SteelCoil & { orderCount: number }) => [
                c.folio,
                c.supplier?.name ?? null,
                c.orderCount
            ])
        ).toEqual([
            [9054, "Ternium", 2],
            [9055, "Ternium", 0],
            [9056, null, 0]
        ])
    })

    it("returns 404 for an invoice no coil has, and 400 without one", async () => {
        const missing = await request(server).get("/api/traceability/invoices?invoice=X-1")
        const empty = await request(server).get("/api/traceability/invoices")
        expect(missing.status).toBe(404)
        expect(empty.status).toBe(400)
    })
})

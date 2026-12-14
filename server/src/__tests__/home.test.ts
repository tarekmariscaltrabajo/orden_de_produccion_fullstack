import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import SteelCoil, { grossWeight } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import PartNumber from "../models/PartNumber.model"

// Only the clock is fake: 2 December 2026 at 9:00 in the plant
const nine = new Date("2026-12-02T15:00:00Z")
beforeAll(async () => {
    jest.useFakeTimers({
        now: nine,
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

// The plant's clock, minutes after 9:00 of 2 December
const at = (minutes: number) => jest.setSystemTime(new Date(nine.getTime() + minutes * 60000))

// Ids, by creation order:
// presses 4 (1) and 7 (2);
// dies TRP-CO-ALB-3004-LR (1, LR, presses 4 and 7) with a left (1) and a right (2) part number,
// TRP-ED-WL-4000-C4 (2, C4) with no part number, and TRP-AA-C1 (3, inactive, none either);
// part numbers pt-sin-troquel (3) with no die, and pt-viejo (4), inactive, with no die either;
// coils 9054 (1) and 9055 (2), 1000 kg
beforeEach(async () => {
    at(0)
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    await PartNumber.truncate({ cascade: true, restartIdentity: true })
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })

    const material = await Material.create({ code: "AC-CMAL3004LR" })
    const [press4, press7] = [await Press.create({ number: 4 }), await Press.create({ number: 7 })]
    const lr = await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 })
    await lr.$set("presses", [press4, press7])
    await PartNumber.create({ code: "ESB3004I-AA", name: "Izq", dieId: lr.id, position: "left" })
    await PartNumber.create({ code: "ESB3004D-AA", name: "Der", dieId: lr.id, position: "right" })
    await Die.create({ name: "TRP-ED-WL-4000-C4", kind: "C", piecesPerStroke: 4 })
    await Die.create({ name: "TRP-AA-C1", kind: "C", piecesPerStroke: 1, isActive: false })
    await PartNumber.create({ code: "pt-sin-troquel", name: "Ángulo" })
    await PartNumber.create({ code: "pt-viejo", name: "Viejo", isActive: false })

    for (const folio of [9054, 9055]) {
        await SteelCoil.create({
            folio,
            materialId: material.id,
            invoice: "F-12345",
            coilNumber: `R-${folio}`,
            weightKg: 1000,
            widthMm: 475,
            thicknessMm: 1.75,
            feedMm: 260,
            grossWeightKg: grossWeight(475, 1.75, 260)
        })
    }
})

const createOrder = (order: object) =>
    request(server)
        .post("/api/orders")
        .send({ shift: 1, ...order })
        .expect(201)

// An hour of an order made with the LR die: its first part is the left one
const captureHour = (orderId: number, firstPart: number, hour: number, left: number) =>
    request(server)
        .post(`/api/orders/${orderId}/hours`)
        .send({
            hour,
            shift: 1,
            parts: [
                { orderPartId: firstPart, pieces: left, scrapPieces: 2 },
                { orderPartId: firstPart + 1, pieces: left - 10, scrapPieces: 3 }
            ]
        })
        .expect(201)

const home = async () => (await request(server).get("/api/home").expect(200)).body.data

describe("GET /api/home", () => {
    it("lists the open orders by press, with each side's pieces and the last hour", async () => {
        // 9973 (1) on press 7, parts 1 and 2; 9972 (2) on press 4, parts 3 and 4
        await createOrder({ number: 9973, dieId: 1, pressId: 2, coilFolio: 9054 })
        await createOrder({ number: 9972, dieId: 1, pressId: 1, coilFolio: 9055 })
        await captureHour(1, 1, 7, 300)
        await captureHour(1, 1, 8, 250)

        const { openOrders, staleAfterHours } = await home()
        expect(staleAfterHours).toBe(2)
        expect(openOrders.map((order: { number: number }) => order.number)).toEqual([9972, 9973])
        expect(openOrders[1]).toMatchObject({
            number: 9973,
            shift: 1,
            subfolio: "9054.0",
            press: { number: 7 },
            die: { name: "TRP-CO-ALB-3004-LR" },
            hourCount: 2,
            lastHour: 8,
            stale: false
        })
        expect(
            openOrders[1].parts.map((part: { position: string; pieces: number }) => [
                part.position,
                part.pieces
            ])
        ).toEqual([
            ["left", 550],
            ["right", 530]
        ])
        expect(openOrders[0]).toMatchObject({ hourCount: 0, lastHour: null, lastCaptureAt: null })
        expect(openOrders[0].parts[0]).toMatchObject({
            pieces: 0,
            partNumber: { code: "ESB3004I-AA" }
        })
    })

    it("leaves out closed and deactivated orders", async () => {
        await createOrder({ number: 9973, dieId: 1, pressId: 2, coilFolio: 9054 })
        await createOrder({ number: 9972, dieId: 1, pressId: 1, coilFolio: 9055 })
        await captureHour(1, 1, 7, 300)
        await request(server)
            .patch("/api/orders/1/close")
            .send({ steelFinished: false, leftoverKg: 100 })
            .expect(200)
        await request(server)
            .patch("/api/orders/2/deactivate")
            .send({ reason: "Se capturó dos veces" })
            .expect(200)

        const { openOrders, pending } = await home()
        expect(openOrders).toEqual([])
        expect(pending.staleOrders).toEqual([])
    })

    it("flags an open order after two hours without a captured hour", async () => {
        await createOrder({ number: 9973, dieId: 1, pressId: 2, coilFolio: 9054 })

        at(120)
        expect((await home()).openOrders[0].stale).toBe(false)

        // Opened at 9:00 with no hours: past 11:00 it is behind
        at(121)
        let data = await home()
        expect(data.openOrders[0].stale).toBe(true)
        expect(data.pending.staleOrders).toEqual([
            {
                id: 1,
                number: 9973,
                pressNumber: 7,
                hourCount: 0,
                since: "2026-12-02T15:00:00.000Z"
            }
        ])

        // An hour captured at 11:01 starts the count again
        await captureHour(1, 1, 10, 300)
        data = await home()
        expect(data.openOrders[0]).toMatchObject({
            stale: false,
            lastCaptureAt: "2026-12-02T17:01:00.000Z"
        })

        at(242)
        data = await home()
        expect(data.pending.staleOrders).toEqual([
            expect.objectContaining({
                number: 9973,
                hourCount: 1,
                since: "2026-12-02T17:01:00.000Z"
            })
        ])
    })

    it("lists active dies missing a part number and active part numbers with no die", async () => {
        let { pending } = await home()
        expect(pending.diesMissingPartNumbers).toEqual([
            { id: 2, name: "TRP-ED-WL-4000-C4", missing: ["center"] }
        ])
        expect(pending.partNumbersWithoutDie).toEqual([
            { id: 3, code: "pt-sin-troquel", name: "Ángulo" }
        ])

        // An inactive part number leaves its place empty
        await PartNumber.update({ isActive: false }, { where: { id: 2 } })
        pending = (await home()).pending
        expect(pending.diesMissingPartNumbers).toEqual([
            { id: 1, name: "TRP-CO-ALB-3004-LR", missing: ["right"] },
            { id: 2, name: "TRP-ED-WL-4000-C4", missing: ["center"] }
        ])
    })

    it("lists active dies without material, until each has its own", async () => {
        let { pending } = await home()
        expect(pending.diesWithoutMaterial).toEqual([
            { id: 1, name: "TRP-CO-ALB-3004-LR" },
            { id: 2, name: "TRP-ED-WL-4000-C4" }
        ])

        await Die.update({ materialId: 1 }, { where: { id: 1 } })
        await Die.update({ isActive: false }, { where: { id: 2 } })
        pending = (await home()).pending
        expect(pending.diesWithoutMaterial).toEqual([])
    })

    it("tells the latest things that happened, newest first", async () => {
        at(10)
        await createOrder({ number: 9973, dieId: 1, pressId: 2, coilFolio: 9054 })
        at(70)
        await captureHour(1, 1, 9, 300)
        at(80)
        await request(server)
            .patch("/api/orders/1/close")
            .send({ steelFinished: false, leftoverKg: 100 })
            .expect(200)

        const { recent } = await home()
        expect(recent.map((event: { kind: string; at: string }) => [event.kind, event.at])).toEqual(
            [
                ["order_closed", "2026-12-02T16:20:00.000Z"],
                ["hour_captured", "2026-12-02T16:10:00.000Z"],
                ["order_opened", "2026-12-02T15:10:00.000Z"],
                ["coil_registered", "2026-12-02T15:00:00.000Z"],
                ["coil_registered", "2026-12-02T15:00:00.000Z"]
            ]
        )
        expect(recent[0].order).toEqual({ id: 1, number: 9973, subfolio: "9054.0", pressNumber: 7 })
        expect(recent[1].hour).toBe(9)
        expect(recent[3].coil).toMatchObject({ materialCode: "AC-CMAL3004LR" })
    })

    it("shows no more than eight of them", async () => {
        const material = await Material.findOne()
        for (let i = 1; i <= 10; i++) {
            at(i)
            await SteelCoil.create({
                folio: 9100 + i,
                materialId: material!.id,
                invoice: "F-1",
                coilNumber: `R-${i}`,
                weightKg: 1000,
                widthMm: 475,
                thicknessMm: 1.75,
                feedMm: 260,
                grossWeightKg: grossWeight(475, 1.75, 260)
            })
        }
        const { recent } = await home()
        expect(recent).toHaveLength(8)
        expect(recent[0].coil.folio).toBe(9110)
    })
})

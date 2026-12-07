import request from "supertest"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import SteelCoil, { grossWeight } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import PartNumber from "../models/PartNumber.model"

// Only the clock is fake: 2 December 2026 at 9:00 in the plant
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
})

afterAll(async () => {
    jest.useRealTimers()
    await db.close()
})

// Ids, by creation order:
// press 7 (1); die TRP-CO-ALB-3004-LR (1, LR, press 7) with a left (1) and a right (2) part
// number; die TRP-OLD-LR (2), inactive; coils 9054 (1), 9055 (2) and 9056 (3), 1000 kg
beforeEach(async () => {
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    await PartNumber.truncate({ cascade: true, restartIdentity: true })
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })

    const material = await Material.create({ code: "AC-CMAL3004LR" })
    const press = await Press.create({ number: 7 })
    const die = await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 })
    await die.$set("presses", [press])
    await PartNumber.create({ code: "ESB3004I-AA", name: "Izq", dieId: die.id, position: "left" })
    await PartNumber.create({ code: "ESB3004D-AA", name: "Der", dieId: die.id, position: "right" })
    await Die.create({ name: "TRP-OLD-LR", kind: "LR", piecesPerStroke: 1, isActive: false })
    for (const folio of [9054, 9055, 9056]) {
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

// An order on the die with coil 9054 (or another), with one hour so it can close. Order n
// has parts 2n-1 (left) and 2n (right)
async function openOrder(number = 9973, coilFolio = 9054, id = 1) {
    await request(server)
        .post("/api/orders")
        .send({ number, dieId: 1, pressId: 1, shift: 1, coilFolio })
        .expect(201)
    await request(server)
        .post(`/api/orders/${id}/hours`)
        .send({
            hour: 7,
            shift: 1,
            parts: [
                { orderPartId: id * 2 - 1, pieces: 300, scrapPieces: 1 },
                { orderPartId: id * 2, pieces: 300, scrapPieces: 1 }
            ]
        })
        .expect(201)
}
const close = (body: object, id = 1) =>
    request(server)
        .patch(`/api/orders/${id}/close`)
        .send({ steelFinished: false, leftoverKg: 100, ...body })
const die = async () => (await request(server).get("/api/dies/1")).body.data
const cards = async () => (await request(server).get("/api/dies/1/cards")).body.data
const repair = (body: object, id = 1) =>
    request(server)
        .post(`/api/dies/${id}/repair`)
        .send({ day: "2026-12-02", reason: "Punzón IZQ despostillado", ...body })
const release = (body: object) =>
    request(server)
        .post("/api/dies/1/release")
        .send({ day: "2026-12-02", reason: "Se cambió el punzón", ...body })

describe("the die's card when an order closes", () => {
    it("asks for the card, and for what is wrong with a red one", async () => {
        await openOrder()
        let res = await close({})
        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            expect.objectContaining({ path: "dieCard", msg: "Die card is required" })
        ])

        res = await close({ dieCard: "blanca" })
        expect(res.body.errors[0]).toMatchObject({ msg: "Die card must be green or red" })

        res = await close({ dieCard: "red", dieIssue: "   " })
        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            expect.objectContaining({
                path: "dieIssue",
                msg: "Die issue is required with a red card"
            })
        ])

        res = await close({ dieCard: "green", dieIssue: "Nada", maintenanceFolio: "MT-1" })
        expect(res.body.errors.map((error: { path: string }) => error.path)).toEqual([
            "dieIssue",
            "maintenanceFolio"
        ])

        res = await close({ dieCard: "red", dieIssue: "Rebaba", maintenanceFolio: "1".repeat(31) })
        expect(res.body.errors[0]).toMatchObject({
            path: "maintenanceFolio",
            msg: "Maintenance folio must be up to 30 characters"
        })
        // Nothing was closed
        expect((await request(server).get("/api/orders/1")).body.data.status).toBe("open")
    })

    it("closes with a green card: it goes in the history and the die stays as it was", async () => {
        await openOrder()
        const res = await close({ dieCard: "green" })
        expect(res.status).toBe(200)
        expect(res.body.data.dieCard).toMatchObject({
            kind: "green",
            day: "2026-12-02",
            reason: null,
            maintenanceFolio: null
        })
        expect((await die()).inRepair).toBe(false)
        expect(await cards()).toEqual([
            expect.objectContaining({
                kind: "green",
                order: { id: 1, number: 9973, subfolio: "9054.0" }
            })
        ])
    })

    it("closes with a red card: the die goes into repair and no new order can use it", async () => {
        await openOrder()
        const res = await close({
            dieCard: "red",
            dieIssue: "  Punzón IZQ despostillado  ",
            maintenanceFolio: " MT-1182 "
        })
        expect(res.status).toBe(200)
        expect(res.body.data.dieCard).toMatchObject({
            kind: "red",
            reason: "Punzón IZQ despostillado",
            maintenanceFolio: "MT-1182"
        })

        const repaired = await die()
        expect(repaired.inRepair).toBe(true)
        expect(repaired.repair).toMatchObject({
            kind: "red",
            day: "2026-12-02",
            reason: "Punzón IZQ despostillado",
            maintenanceFolio: "MT-1182",
            order: { number: 9973, subfolio: "9054.0" }
        })

        const order = { number: 9974, dieId: 1, pressId: 1, shift: 1, coilFolio: 9055 }
        const created = await request(server).post("/api/orders").send(order)
        expect(created.status).toBe(409)
        expect(created.body.errors).toEqual([
            expect.objectContaining({ msg: "Die is in repair", path: "dieId" })
        ])
        const preview = await request(server).post("/api/orders/preview").send(order)
        expect(preview.status).toBe(409)
    })

    it("lets another open order on the die go on and close", async () => {
        await openOrder(9973, 9054, 1)
        await openOrder(9974, 9055, 2)
        await close({ dieCard: "red", dieIssue: "Rebaba" }, 1)

        // The other one closes, even green: only a release takes the die out of repair
        const res = await close({ dieCard: "green" }, 2)
        expect(res.status).toBe(200)
        expect((await die()).inRepair).toBe(true)
        expect((await cards()).map((card: { kind: string }) => card.kind)).toEqual(["green", "red"])
    })

    it("shows no card for an open order", async () => {
        await openOrder()
        const res = await request(server).get("/api/orders/1")
        expect(res.body.data.dieCard).toBeNull()
    })
})

describe("POST /api/dies/:id/repair and /release", () => {
    it("sends a die to repair from the catalog, with no order", async () => {
        const res = await repair({ maintenanceFolio: "" })
        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            kind: "red",
            day: "2026-12-02",
            reason: "Punzón IZQ despostillado",
            maintenanceFolio: null,
            order: null
        })
        expect((await die()).repair).toMatchObject({ reason: "Punzón IZQ despostillado" })

        const again = await repair({})
        expect(again.status).toBe(409)
        expect(again.body.errors).toEqual([{ msg: "Die is already in repair" }])
    })

    it("does not send an inactive die, nor take a future day or an empty reason", async () => {
        expect((await repair({}, 2)).body.errors).toEqual([{ msg: "Die is inactive" }])
        const res = await repair({ day: "2026-12-03", reason: " " })
        expect(res.status).toBe(400)
        expect(res.body.errors.map((error: { msg: string }) => error.msg)).toEqual([
            "Day cannot be in the future",
            "Reason cannot be empty"
        ])
        expect((await request(server).post("/api/dies/99/repair").send({})).status).toBe(400)
    })

    it("releases a die in repair: a new order can use it again", async () => {
        await repair({ day: "2026-12-01" })
        const early = await release({ day: "2026-11-30" })
        expect(early.status).toBe(400)
        expect(early.body.errors).toEqual([
            { msg: "Release day cannot be before the repair", path: "day" }
        ])

        const res = await release({})
        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({ kind: "released", reason: "Se cambió el punzón" })
        expect(await die()).toMatchObject({ inRepair: false, repair: null })

        await openOrder()
        expect((await cards()).map((card: { kind: string }) => card.kind)).toEqual([
            "released",
            "red"
        ])
    })

    it("does not release a die that is not in repair", async () => {
        const res = await release({})
        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([{ msg: "Die is not in repair" }])
    })

    it("filters the list by dies in repair", async () => {
        await repair({})
        const inRepair = await request(server).get("/api/dies?inRepair=true")
        expect(inRepair.body.data.map((d: { name: string }) => d.name)).toEqual([
            "TRP-CO-ALB-3004-LR"
        ])
        expect(inRepair.body.data[0].repair).toMatchObject({ kind: "red" })
        const fine = await request(server).get("/api/dies?inRepair=false&includeInactive=true")
        expect(fine.body.data.map((d: { name: string }) => d.name)).toEqual(["TRP-OLD-LR"])
        expect(fine.body.data[0].repair).toBeNull()
        expect((await request(server).get("/api/dies?inRepair=yes")).status).toBe(400)
    })
})

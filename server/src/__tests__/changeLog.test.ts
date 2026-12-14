import request from "supertest"
import server from "../server"
import db from "../config/db"
import ChangeLog from "../models/ChangeLog.model"
import Role, { PERMISSIONS } from "../models/Role.model"
import User from "../models/User.model"
import { hashSecret } from "../handlers/credentials"

const cookies: Record<string, string> = {}

// Two people use the app: María and Juan
beforeEach(async () => {
    await db.sync({ force: true })
    const role = await Role.create({ name: "Líder", permissions: [...PERMISSIONS] })
    for (const [username, name] of [
        ["maria", "María López"],
        ["juan", "Juan Pérez"]
    ]) {
        await User.create({
            username,
            name,
            roleId: role.id,
            secretHash: await hashSecret("2580"),
            mustChangeSecret: false
        })
        const res = await request(server).post("/api/auth/login").send({ username, secret: "2580" })
        cookies[username] = res.headers["set-cookie"][0].split(";")[0]
    }
})

afterAll(async () => {
    await db.close()
})

type Method = "get" | "post" | "put" | "patch" | "delete"
async function as(who: string, method: Method, path: string, body?: object) {
    const res = await request(server)[method](path).set("Cookie", cookies[who]).send(body)
    if (res.status >= 400) throw new Error(`${method} ${path}: ${JSON.stringify(res.body)}`)
    return res.body.data
}

const coilData = (changes: object = {}) => ({
    folio: 9172,
    materialId: 1,
    supplierId: null,
    invoice: "65062",
    coilNumber: "R-7789",
    weightKg: 2455,
    widthMm: 475,
    thicknessMm: 1.75,
    scrapPercent: 2,
    notes: null,
    ...changes
})

// An LR die on press 7 with its two part numbers, and one coil of its material
async function setUp(who = "maria") {
    await as(who, "post", "/api/materials", { code: "AC-1" })
    await as(who, "post", "/api/presses", { number: 7 })
    await as(who, "post", "/api/dies", {
        name: "TRP-1-LR",
        kind: "LR",
        piecesPerStroke: 1,
        pressIds: [1],
        materialId: 1
    })
    for (const [code, position] of [
        ["IZQ-1", "left"],
        ["DER-1", "right"]
    ]) {
        await as(who, "post", "/api/part-numbers", { code, name: code, dieId: 1, position })
    }
    await as(who, "post", "/api/coils", { ...coilData(), feedMm: 260 })
}

const createOrder = (who: string) =>
    as(who, "post", "/api/orders", {
        number: 9916,
        dieId: 1,
        pressId: 1,
        shift: 1,
        coilFolio: 9172
    })
const hour = (left: number, changes: object = {}) => ({
    hour: 8,
    shift: 1,
    parts: [
        { orderPartId: 1, pieces: left, scrapPieces: 0 },
        { orderPartId: 2, pieces: 200, scrapPieces: 3 }
    ],
    ...changes
})

const last = async () => (await ChangeLog.findOne({ order: [["id", "DESC"]] }))!
const maria = { id: 1, name: "María López" }
const juan = { id: 2, name: "Juan Pérez" }

describe("who did each thing in an order", () => {
    it("writes down every step with its values, and the detail says who", async () => {
        await setUp()
        await createOrder("maria")
        expect(await last()).toMatchObject({
            userId: 1,
            entity: "order",
            entityId: 1,
            label: "9916",
            action: "created"
        })
        expect((await last()).changes).toContainEqual({ field: "coil", from: null, to: "9172.0" })

        await as("juan", "post", "/api/orders/1/hours", hour(180))
        expect(await last()).toMatchObject({
            userId: 2,
            action: "hour_captured",
            detail: { hourId: 1, hour: 8 }
        })

        await as("maria", "put", "/api/orders/1/hours/1", hour(200))
        expect(await last()).toMatchObject({
            userId: 1,
            action: "hour_corrected",
            changes: [{ field: "pieces.left", from: 180, to: 200 }]
        })

        await as("juan", "post", "/api/orders/1/hours", hour(50, { hour: 9 }))
        await as("juan", "delete", "/api/orders/1/hours/2")
        expect(await last()).toMatchObject({ userId: 2, action: "hour_deleted" })
        expect((await last()).changes).toContainEqual({ field: "pieces.left", from: 50, to: null })

        await as("maria", "patch", "/api/orders/1/close", { steelFinished: true })
        expect(await last()).toMatchObject({ userId: 1, action: "closed" })

        expect((await as("maria", "get", "/api/orders/1")).people).toEqual({
            createdBy: maria,
            closedBy: maria,
            deactivatedBy: null,
            lastHourBy: juan
        })
    })

    it("writes down a deactivation with its reason", async () => {
        await setUp()
        await createOrder("maria")
        await as("juan", "patch", "/api/orders/1/deactivate", { reason: "Duplicada" })
        expect(await last()).toMatchObject({
            userId: 2,
            action: "deactivated",
            changes: [{ field: "reason", from: null, to: "Duplicada" }]
        })
        expect((await as("maria", "get", "/api/orders/1")).people.deactivatedBy).toEqual(juan)
    })
})

describe("who did each thing to a coil", () => {
    it("writes down what changed, with names instead of ids", async () => {
        await setUp()
        await as("maria", "post", "/api/suppliers", { name: "San Luis Metal Forming" })
        await as("juan", "put", "/api/coils/1", coilData({ supplierId: 1, weightKg: 2400.5 }))
        expect(await last()).toMatchObject({
            userId: 2,
            entity: "coil",
            label: "9172",
            action: "edited",
            changes: [
                { field: "supplier", from: null, to: "San Luis Metal Forming" },
                { field: "weightKg", from: 2455, to: 2400.5 }
            ]
        })

        await as("juan", "patch", "/api/coils/1/deactivate", { reason: "Oxidado" })
        expect(await last()).toMatchObject({
            action: "deactivated",
            changes: [
                { field: "status", from: "available", to: "inactive" },
                { field: "reason", from: null, to: "Oxidado" }
            ]
        })
        await as("maria", "patch", "/api/coils/1/reactivate")
        expect(await last()).toMatchObject({ userId: 1, action: "reactivated" })

        expect((await as("maria", "get", "/api/coils/1")).people).toEqual({
            createdBy: maria,
            editedBy: juan,
            deactivatedBy: juan
        })
    })
})

describe("who made each movement", () => {
    it("gives the person of an adjustment, an exit and a closing", async () => {
        await setUp()
        await createOrder("maria")
        await as("juan", "post", "/api/orders/1/hours", hour(200))
        await as("maria", "patch", "/api/orders/1/close", { steelFinished: true })
        const day = "2026-12-01"
        await as("juan", "post", "/api/finished-products/1/adjustments", {
            day,
            quantity: -15,
            reason: "Conteo físico"
        })
        expect(await last()).toMatchObject({
            userId: 2,
            entity: "finished_product",
            label: "IZQ-1",
            action: "adjustment"
        })
        expect((await last()).changes[0]).toEqual({ field: "stockPieces", from: 200, to: 185 })
        await as("maria", "post", "/api/finished-products/1/exits", {
            day,
            quantity: 5,
            reference: "R-1"
        })

        const { movements } = await as("maria", "get", "/api/finished-products/1")
        const by = (kind: string) =>
            movements.find((movement: { kind: string }) => movement.kind === kind).by
        expect(by("production")).toEqual(maria)
        expect(by("adjustment")).toEqual(juan)
        expect(by("exit")).toEqual(maria)
    })
})

describe("the catalogs", () => {
    it("writes down each new one", async () => {
        await setUp()
        const log = await ChangeLog.findAll({ order: [["id", "ASC"]] })
        expect(log.map(({ entity, label, action }) => [entity, label, action])).toEqual([
            ["material", "AC-1", "created"],
            ["press", "7", "created"],
            ["die", "TRP-1-LR", "created"],
            ["part_number", "IZQ-1", "created"],
            ["part_number", "DER-1", "created"],
            ["coil", "9172", "created"]
        ])
    })

    it("writes down what each edit changed", async () => {
        await setUp()
        const changed = async (path: string, body: object) => {
            await as("juan", "put", path, body)
            return (await last()).changes
        }
        await as("maria", "post", "/api/presses", { number: 8 })
        const die = { name: "TRP-1-LR", kind: "LR", piecesPerStroke: 1, isActive: true }
        expect(await changed("/api/dies/1", { ...die, pressIds: [1, 2] })).toEqual([
            { field: "presses", from: "7", to: "7, 8" }
        ])
        expect(await changed("/api/dies/1", { ...die, materialId: null })).toEqual([
            { field: "material", from: "AC-1", to: null }
        ])
        expect(
            await changed("/api/part-numbers/1", {
                code: "IZQ-1",
                name: "Pieza izquierda",
                isActive: true,
                dieId: null,
                position: null
            })
        ).toEqual([
            { field: "name", from: "IZQ-1", to: "Pieza izquierda" },
            { field: "die", from: "TRP-1-LR", to: null },
            { field: "position", from: "left", to: null }
        ])
        expect(await changed("/api/presses/2", { number: 9, isActive: true })).toEqual([
            { field: "number", from: 8, to: 9 }
        ])
        expect(
            await changed("/api/materials/1", { code: "AC-1", description: "CR", isActive: false })
        ).toEqual([
            { field: "description", from: null, to: "CR" },
            { field: "isActive", from: true, to: false }
        ])
        await as("maria", "post", "/api/suppliers", { name: "AHMSA" })
        expect(await changed("/api/suppliers/1", { name: "Ternium", isActive: true })).toEqual([
            { field: "name", from: "AHMSA", to: "Ternium" }
        ])
    })

    it("writes nothing when a form is saved without changes, or the change fails", async () => {
        await setUp()
        const before = await ChangeLog.count()
        await as("juan", "put", "/api/coils/1", coilData())
        await as("juan", "put", "/api/presses/1", { number: 7, isActive: true })
        const repeated = await request(server)
            .post("/api/presses")
            .set("Cookie", cookies.juan)
            .send({ number: 7 })
        expect(repeated.status).toBe(409)
        expect(await ChangeLog.count()).toBe(before)
    })
})

describe("the coil's log", () => {
    it("says who did each thing to the coil and to its orders", async () => {
        await setUp()
        await createOrder("juan")
        await as("juan", "post", "/api/orders/1/hours", hour(200))
        await as("maria", "patch", "/api/orders/1/close", { steelFinished: false, leftoverKg: 900 })
        await as("juan", "patch", "/api/coils/1/deactivate", { reason: "Oxidado" })

        const { log } = await as("maria", "get", "/api/coils/1")
        expect(log.map(({ event, by }: { event: string; by: object }) => [event, by])).toEqual([
            ["coilDeactivated", juan],
            ["orderClosed", maria],
            ["orderCreated", juan],
            ["registered", maria]
        ])
    })
})

describe("what was done before the app had users", () => {
    it("says nobody did it", async () => {
        await setUp()
        await createOrder("maria")
        await ChangeLog.truncate()

        const coil = await as("maria", "get", "/api/coils/1")
        expect(coil.people).toEqual({ createdBy: null, editedBy: null, deactivatedBy: null })
        expect(coil.log.map(({ by }: { by: object | null }) => by)).toEqual([null, null])
        expect((await as("maria", "get", "/api/orders/1")).people.createdBy).toBeNull()
    })
})

import request, { signIn } from "./fixtures/signedIn"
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
    await signIn()
})

afterAll(async () => {
    jest.useRealTimers()
    await db.close()
})

// Ids, by creation order:
// materials AC-CMAL3004LR (1), AC-ZINC (2, inactive, no coils) and AC-BETA (3);
// presses 4 (1) and 7 (2);
// dies: TRP-CO-ALB-3004-LR (1, LR, presses 4 and 7), TRP-TI-P42-104-C2 (2, C2, press 7),
// TRP-ED-WL-4000-C4 (3, C4, press 4) and TRP-AA-C1 (4, C1, inactive);
// part numbers ESB3004D-AA (1) and ESB3004I-AA (2) of die 1, T15-DC-0104 (3) of die 2,
// 308009504000 (4) of die 3, and pt-sin-troquel (5) with no die;
// coils 9054 to 9057 of material 1, 1000 kg, and 9058 of material 3, 1500 kg, inactive
beforeEach(async () => {
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    await PartNumber.truncate({ cascade: true, restartIdentity: true })
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })

    const material = await Material.create({ code: "AC-CMAL3004LR" })
    await Material.create({ code: "AC-ZINC", isActive: false })
    const beta = await Material.create({ code: "AC-BETA" })
    const [press4, press7] = [await Press.create({ number: 4 }), await Press.create({ number: 7 })]

    const lr = await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 })
    await lr.$set("presses", [press4, press7])
    await PartNumber.create({ code: "ESB3004D-AA", name: "Der", dieId: lr.id, position: "right" })
    await PartNumber.create({ code: "ESB3004I-AA", name: "izq", dieId: lr.id, position: "left" })
    const c2 = await Die.create({ name: "TRP-TI-P42-104-C2", kind: "C", piecesPerStroke: 2 })
    await c2.$set("presses", [press7])
    await PartNumber.create({
        code: "T15-DC-0104",
        name: "Bisagra",
        dieId: c2.id,
        position: "center"
    })
    const c4 = await Die.create({ name: "TRP-ED-WL-4000-C4", kind: "C", piecesPerStroke: 4 })
    await c4.$set("presses", [press4])
    await PartNumber.create({
        code: "308009504000",
        name: "Clip",
        dieId: c4.id,
        position: "center"
    })
    await Die.create({ name: "TRP-AA-C1", kind: "C", piecesPerStroke: 1, isActive: false })
    await PartNumber.create({ code: "pt-sin-troquel", name: "angulo" })

    const label = { widthMm: 475, thicknessMm: 1.75, feedMm: 260 }
    for (const folio of [9054, 9055, 9056, 9057]) {
        await SteelCoil.create({
            folio,
            materialId: material.id,
            invoice: folio === 9056 ? "f-100" : "F-200",
            coilNumber: `R-${folio}`,
            weightKg: 1000,
            ...label,
            grossWeightKg: grossWeight(475, 1.75, 260)
        })
    }
    await SteelCoil.create({
        folio: 9058,
        materialId: beta.id,
        invoice: "F-050",
        coilNumber: "R-9058",
        weightKg: 1500,
        ...label,
        grossWeightKg: grossWeight(475, 1.75, 260),
        status: "inactive",
        inactiveReason: "Golpeado"
    })
})

const createOrder = (order: object) =>
    request(server)
        .post("/api/orders")
        .send({ shift: 1, ...order })
        .expect(201)

// Orders 9973 (1) on press 7 with die 1 and coil 9054, closed with 100 kg left;
// 9971 (2) on press 7, shift 2, with die 2 and coil 9055, open;
// 9972 (3) on press 4 with die 3 and coil 9056, open
async function threeOrders() {
    await createOrder({ number: 9973, dieId: 1, pressId: 2, coilFolio: 9054 })
    await createOrder({ number: 9971, dieId: 2, pressId: 2, shift: 2, coilFolio: 9055 })
    await createOrder({ number: 9972, dieId: 3, pressId: 1, coilFolio: 9056 })
    await request(server)
        .post("/api/orders/1/hours")
        .send({
            hour: 7,
            shift: 1,
            parts: [
                { orderPartId: 1, pieces: 300, scrapPieces: 0 },
                { orderPartId: 2, pieces: 300, scrapPieces: 0 }
            ]
        })
        .expect(201)
    await request(server)
        .patch("/api/orders/1/close")
        .send({ steelFinished: false, leftoverKg: 100 })
        .expect(200)
}

const list = async (path: string) => {
    const response = await request(server).get(path).expect(200)
    return response.body.data
}
const numbers = async (query: string) =>
    (await list(`/api/orders?${query}`)).map((order: { number: number }) => order.number)
const folios = async (query: string) =>
    (await list(`/api/coils?${query}`)).map((coil: { folio: number }) => coil.folio)
const codes = async (path: string) =>
    (await list(path)).map((item: { code?: string; name?: string }) => item.code ?? item.name)

describe("sorting a list by a column", () => {
    it("keeps the usual order without a column, even with a direction", async () => {
        await threeOrders()
        expect(await numbers("")).toEqual([9973, 9972, 9971])
        expect(await numbers("direction=asc")).toEqual([9973, 9972, 9971])
    })

    it("sorts by a column up by default, and down when asked", async () => {
        await threeOrders()
        expect(await numbers("sort=number")).toEqual([9971, 9972, 9973])
        expect(await numbers("sort=number&direction=desc")).toEqual([9973, 9972, 9971])
    })

    it("sorts by the press and then the shift, and by the coil's subfolio", async () => {
        await threeOrders()
        expect(await numbers("sort=press")).toEqual([9972, 9973, 9971])
        expect(await numbers("sort=press&direction=desc")).toEqual([9971, 9973, 9972])
        expect(await numbers("sort=coil")).toEqual([9973, 9971, 9972])
    })

    it("sorts orders by the goal of all their part numbers, and by status in its own order", async () => {
        await threeOrders()
        // Same coil weight: the LR die makes 1 + 1 a stroke and the C2 die 2, a tie that keeps
        // the usual order; the C4 die makes 4
        const orders = await list("/api/orders?sort=goal")
        expect(
            orders.map((order: { number: number; parts: { goalPieces: number }[] }) => [
                order.number,
                order.parts.reduce((sum, part) => sum + part.goalPieces, 0)
            ])
        ).toEqual([
            [9973, 1154],
            [9971, 1154],
            [9972, 2308]
        ])
        expect(await numbers("sort=goal&direction=desc")).toEqual([9972, 9973, 9971])

        expect(await numbers("sort=status")).toEqual([9972, 9971, 9973])
        expect(await numbers("sort=status&direction=desc")).toEqual([9973, 9972, 9971])
    })

    it("pages through the sorted list", async () => {
        await threeOrders()
        expect(await numbers("sort=number&limit=2&page=2")).toEqual([9973])
    })

    it("puts coils on a press first and inactive ones last both ways, by available", async () => {
        await threeOrders()
        // 9055 and 9056 are on a press; 9054 has its leftover of 100 kg and 9057 its 1000 kg;
        // 9058 is inactive. The coils on a press tie, in the usual order
        expect(await folios("sort=available")).toEqual([9056, 9055, 9054, 9057, 9058])
        expect(await folios("sort=available&direction=desc")).toEqual([
            9056, 9055, 9057, 9054, 9058
        ])
    })

    it("sorts coils by text without minding capitals, by orders and by status", async () => {
        await threeOrders()
        expect((await folios("sort=invoice")).slice(0, 2)).toEqual([9058, 9056])
        expect(await folios("sort=orders&direction=desc")).toEqual([9056, 9055, 9054, 9058, 9057])
        expect(await folios("sort=status")).toEqual([9057, 9056, 9055, 9054, 9058])
        expect(await folios("sort=material")).toEqual([9058, 9057, 9056, 9055, 9054])
    })

    it("sorts finished product by stock and last movement, with no die last", async () => {
        await threeOrders()
        await request(server)
            .post("/api/finished-products/4/adjustments")
            .send({ quantity: 50, day: "2026-11-30", reason: "Conteo inicial" })
            .expect(201)
        expect(await codes("/api/finished-products?sort=stock&direction=desc")).toEqual([
            "ESB3004D-AA",
            "ESB3004I-AA",
            "308009504000",
            "pt-sin-troquel",
            "T15-DC-0104"
        ])
        expect(await codes("/api/finished-products?sort=lastMovement")).toEqual([
            "308009504000",
            "ESB3004D-AA",
            "ESB3004I-AA",
            "pt-sin-troquel",
            "T15-DC-0104"
        ])
        expect((await codes("/api/finished-products?sort=die&direction=desc")).at(-1)).toBe(
            "pt-sin-troquel"
        )
    })

    it("sorts the catalogs, active first by status", async () => {
        expect(await codes("/api/materials?includeInactive=true&sort=code")).toEqual([
            "AC-BETA",
            "AC-CMAL3004LR",
            "AC-ZINC"
        ])
        expect(
            await codes("/api/materials?includeInactive=true&sort=status&direction=desc")
        ).toEqual(["AC-ZINC", "AC-BETA", "AC-CMAL3004LR"])
        expect(
            await codes("/api/materials?includeInactive=true&sort=coils&direction=desc")
        ).toEqual(["AC-CMAL3004LR", "AC-BETA", "AC-ZINC"])
        expect(await codes("/api/part-numbers?sort=name")).toEqual([
            "pt-sin-troquel",
            "T15-DC-0104",
            "308009504000",
            "ESB3004D-AA",
            "ESB3004I-AA"
        ])
        expect(await codes("/api/dies?includeInactive=true&sort=type")).toEqual([
            "TRP-CO-ALB-3004-LR",
            "TRP-AA-C1",
            "TRP-TI-P42-104-C2",
            "TRP-ED-WL-4000-C4"
        ])
        expect(await codes("/api/dies?includeInactive=true&sort=status&direction=desc")).toEqual([
            "TRP-AA-C1",
            "TRP-CO-ALB-3004-LR",
            "TRP-ED-WL-4000-C4",
            "TRP-TI-P42-104-C2"
        ])
    })

    it("rejects a column the list does not have, or another direction", async () => {
        const response = await request(server).get("/api/coils?sort=lot&direction=up").expect(400)
        expect(response.body.errors).toEqual([
            expect.objectContaining({
                path: "sort",
                code: "invalid_value",
                msg: "Sort must be one of: folio, material, supplier, invoice, coilNumber, weight, available, grossWeight, orders, status"
            }),
            expect.objectContaining({
                path: "direction",
                code: "invalid_value",
                msg: "Direction must be one of: asc, desc"
            })
        ])
        for (const path of [
            "/api/orders",
            "/api/finished-products",
            "/api/materials",
            "/api/part-numbers",
            "/api/dies"
        ]) {
            await request(server).get(`${path}?sort=nope`).expect(400)
        }
    })
})

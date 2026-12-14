import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import Supplier from "../models/Supplier.model"
import SteelCoil, { grossWeight } from "../models/SteelCoil.model"
import ProductionOrder from "../models/ProductionOrder.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"

beforeAll(async () => {
    await db.sync({ force: true })
    await signIn()
})

beforeEach(async () => {
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Supplier.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })
})

afterAll(async () => {
    await db.close()
})

const createSupplier = (body: object) => request(server).post("/api/suppliers").send(body)

const coilBody = (changes: object = {}) => ({
    folio: 9172,
    materialId: 1,
    invoice: "65062",
    coilNumber: "R-7789",
    weightKg: 2455,
    widthMm: 475,
    thicknessMm: 1.75,
    feedMm: 260,
    ...changes
})

describe("POST /api/suppliers", () => {
    it("creates a supplier and returns 201", async () => {
        const res = await createSupplier({ name: "  Ternium   México ", notes: "Rolado en frío" })

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            name: "Ternium México",
            notes: "Rolado en frío",
            isActive: true
        })
    })

    it("saves empty notes as null", async () => {
        const res = await createSupplier({ name: "AHMSA", notes: "  " })
        expect(res.body.data.notes).toBeNull()
    })

    it("returns 400 without a name", async () => {
        for (const name of [undefined, "", "   ", 12]) {
            const res = await createSupplier({ name })
            expect(res.status).toBe(400)
            expect(res.body.errors[0].path).toBe("name")
        }
    })

    it("returns 400 for a name over 100 characters", async () => {
        const res = await createSupplier({ name: "A".repeat(101) })
        expect(res.status).toBe(400)
        expect(res.body.errors[0]).toMatchObject({ path: "name" })
    })

    it("returns 409 for a name that exists, without minding capitals", async () => {
        await createSupplier({ name: "Ternium" })
        const res = await createSupplier({ name: "TERNIUM" })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "name_taken", msg: "Name already exists", path: "name" }
        ])
    })
})

describe("GET /api/suppliers", () => {
    beforeEach(async () => {
        await Supplier.create({ name: "Ternium", notes: "Rolado en frío" })
        await Supplier.create({ name: "AHMSA" })
        await Supplier.create({ name: "Aceros del Norte", isActive: false })
    })

    it("lists the active ones by name, with their coils in use", async () => {
        await Material.create({ code: "AC-1" })
        await SteelCoil.create({ ...coilBody(), supplierId: 1, grossWeightKg: 1 })
        await SteelCoil.create({ ...coilBody({ folio: 9173 }), supplierId: 1, grossWeightKg: 1 })
        await SteelCoil.create({
            ...coilBody({ folio: 9174 }),
            supplierId: 1,
            grossWeightKg: 1,
            status: "inactive"
        })

        const res = await request(server).get("/api/suppliers")

        expect(res.status).toBe(200)
        expect(
            res.body.data.map((s: { name: string; coilCount: number }) => [s.name, s.coilCount])
        ).toEqual([
            ["AHMSA", 0],
            ["Ternium", 2]
        ])
        expect(res.body.meta).toMatchObject({ total: 2 })
    })

    it("includes the inactive ones when asked", async () => {
        const res = await request(server).get("/api/suppliers?includeInactive=true")
        expect(res.body.data).toHaveLength(3)
    })

    it("searches by name or notes", async () => {
        const byName = await request(server).get("/api/suppliers?search=ahm")
        const byNotes = await request(server).get("/api/suppliers?search=frío")
        expect(byName.body.data.map((s: Supplier) => s.name)).toEqual(["AHMSA"])
        expect(byNotes.body.data.map((s: Supplier) => s.name)).toEqual(["Ternium"])
    })

    it("sorts by name, descending", async () => {
        const res = await request(server).get("/api/suppliers?sort=name&direction=desc")
        expect(res.body.data.map((s: Supplier) => s.name)).toEqual(["Ternium", "AHMSA"])
    })

    it("returns 400 for an unknown sort", async () => {
        const res = await request(server).get("/api/suppliers?sort=rfc")
        expect(res.status).toBe(400)
    })
})

describe("GET and PUT /api/suppliers/:id", () => {
    beforeEach(async () => {
        await Supplier.create({ name: "Ternium" })
        await Supplier.create({ name: "AHMSA" })
    })

    it("returns a supplier", async () => {
        const res = await request(server).get("/api/suppliers/1")
        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ id: 1, name: "Ternium" })
    })

    it("returns 404 for one that does not exist", async () => {
        const res = await request(server).get("/api/suppliers/99")
        expect(res.status).toBe(404)
        expect(res.body.errors[0].msg).toBe("Supplier not found")
    })

    it("updates its name, notes and whether it is active", async () => {
        const res = await request(server)
            .put("/api/suppliers/1")
            .send({ name: "Ternium México", notes: "Planta Pesquería", isActive: false })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            name: "Ternium México",
            notes: "Planta Pesquería",
            isActive: false
        })
    })

    it("keeps its own name with other capitals", async () => {
        const res = await request(server)
            .put("/api/suppliers/1")
            .send({ name: "TERNIUM", isActive: true })
        expect(res.status).toBe(200)
    })

    it("returns 409 for the name of another one", async () => {
        const res = await request(server)
            .put("/api/suppliers/1")
            .send({ name: "ahmsa", isActive: true })
        expect(res.status).toBe(409)
        expect(res.body.errors[0].path).toBe("name")
    })

    it("returns 400 without isActive", async () => {
        const res = await request(server).put("/api/suppliers/1").send({ name: "Ternium" })
        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("isActive")
    })
})

describe("the supplier of a coil", () => {
    beforeEach(async () => {
        await Material.create({ code: "AC-CMAL0203LR" })
        await Supplier.create({ name: "Ternium" })
        await Supplier.create({ name: "AHMSA", isActive: false })
    })

    const createCoil = (changes: object = {}) =>
        request(server).post("/api/coils").send(coilBody(changes))

    it("registers a coil with its supplier", async () => {
        const res = await createCoil({ supplierId: 1 })

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            supplierId: 1,
            supplier: { id: 1, name: "Ternium", isActive: true }
        })
    })

    it("registers a coil without one", async () => {
        const res = await createCoil()
        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({ supplierId: null, supplier: null })
    })

    it("returns 400 for a supplier that does not exist or is inactive", async () => {
        const missing = await createCoil({ supplierId: 9 })
        const inactive = await createCoil({ supplierId: 2 })
        const invalid = await createCoil({ supplierId: "uno" })

        expect(missing.body.errors).toEqual([
            { code: "supplier_does_not_exist", msg: "Supplier does not exist", path: "supplierId" }
        ])
        expect(inactive.body.errors).toEqual([
            { code: "supplier_inactive", msg: "Supplier is inactive", path: "supplierId" }
        ])
        expect(invalid.status).toBe(400)
        expect(invalid.body.errors[0].path).toBe("supplierId")
    })

    it("shows it in the detail and the list, and filters the list by it", async () => {
        await createCoil({ supplierId: 1 })
        await createCoil({ folio: 9173 })

        const detail = await request(server).get("/api/coils/1")
        const list = await request(server).get("/api/coils?supplierId=1")

        expect(detail.body.data.supplier).toMatchObject({ name: "Ternium" })
        expect(list.body.data.map((c: SteelCoil) => c.folio)).toEqual([9172])
    })

    it("sorts the list by supplier, coils without one last", async () => {
        await Supplier.create({ name: "Aceros del Norte" })
        await createCoil({ supplierId: 1 })
        await createCoil({ folio: 9173 })
        await createCoil({ folio: 9174, supplierId: 3 })

        const res = await request(server).get("/api/coils?sort=supplier")
        expect(res.body.data.map((c: SteelCoil) => c.folio)).toEqual([9174, 9172, 9173])
    })

    it("can be set or corrected even when the coil has orders", async () => {
        await createCoil()
        const press = await Press.create({ number: 4 })
        const die = await Die.create({ name: "TRP-1", kind: "C", piecesPerStroke: 1 })
        await ProductionOrder.create({
            number: 9916,
            coilId: 1,
            coilSequence: 0,
            dieId: die.id,
            pressId: press.id,
            shift: 1,
            orderDate: "2026-12-10",
            lot: "3440419172",
            startWeightKg: 2455,
            grossWeightKg: grossWeight(475, 1.75, 260),
            scrapPercent: 2,
            strokes: 1
        })
        const { feedMm: _, ...body } = coilBody({ scrapPercent: 2 })

        const res = await request(server)
            .put("/api/coils/1")
            .send({ ...body, supplierId: 1 })

        expect(res.status).toBe(200)
        expect(res.body.data.supplier).toMatchObject({ name: "Ternium" })
    })

    it("keeps a supplier deactivated since, and cannot move to an inactive one", async () => {
        await createCoil({ supplierId: 1 })
        await Supplier.update({ isActive: false }, { where: { id: 1 } })
        const { feedMm: _, ...body } = coilBody({ scrapPercent: 2 })

        const kept = await request(server)
            .put("/api/coils/1")
            .send({ ...body, supplierId: 1, notes: "Golpe en la orilla" })
        const moved = await request(server)
            .put("/api/coils/1")
            .send({ ...body, supplierId: 2 })
        const removed = await request(server)
            .put("/api/coils/1")
            .send({ ...body, supplierId: null })

        expect(kept.status).toBe(200)
        expect(moved.body.errors).toEqual([
            { code: "supplier_inactive", msg: "Supplier is inactive", path: "supplierId" }
        ])
        expect(removed.body.data).toMatchObject({ supplierId: null, supplier: null })
    })
})

describe("GET /api/suppliers/last", () => {
    beforeEach(async () => {
        await Material.create({ code: "AC-CMAL0203LR" })
        await Material.create({ code: "AC-SAE1008-2.0" })
        await Supplier.create({ name: "San Luis Metal Forming" })
        await Supplier.create({ name: "Ternium" })
    })

    const coil = (folio: number, materialId: number, supplierId: number | null) =>
        SteelCoil.create({
            ...coilBody({ folio, materialId, supplierId }),
            grossWeightKg: 1
        })
    const last = (materialId: unknown) =>
        request(server).get("/api/suppliers/last").query({ materialId })

    it("gives the supplier of the last coil of the material that came with one", async () => {
        await coil(9170, 1, 2)
        await coil(9171, 1, 1)
        await coil(9172, 1, null)
        await coil(9173, 2, 2)

        const res = await last(1)

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ id: 1, name: "San Luis Metal Forming" })
    })

    it("skips an inactive supplier, and gives null when there is none", async () => {
        await coil(9170, 1, 2)
        await coil(9171, 1, 1)
        await Supplier.update({ isActive: false }, { where: { id: 1 } })

        const skipped = await last(1)
        const none = await last(2)

        expect(skipped.body.data).toMatchObject({ id: 2, name: "Ternium" })
        expect(none.status).toBe(200)
        expect(none.body.data).toBeNull()
    })

    it("returns 400 without a valid material", async () => {
        const missing = await request(server).get("/api/suppliers/last")
        const invalid = await last("uno")

        expect(missing.status).toBe(400)
        expect(invalid.body.errors[0].path).toBe("materialId")
    })
})

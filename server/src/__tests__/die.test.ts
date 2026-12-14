import type { Response } from "supertest"
import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Die from "../models/Die.model"
import Material from "../models/Material.model"

beforeAll(async () => {
    await db.sync({ force: true })
    await signIn()
})

beforeEach(async () => {
    await Die.truncate({ cascade: true, restartIdentity: true })
})

afterAll(async () => {
    await db.close()
})

const validDie = { name: "TRP-TI-P42-104-C2", kind: "C", piecesPerStroke: 2 }
const lrDie = { name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 }

async function createDie(body: object) {
    return request(server).post("/api/dies").send(body)
}

const names = (res: Response) => res.body.data.map((d: { name: string }) => d.name)

describe("POST /api/dies", () => {
    it("creates a die and returns 201", async () => {
        const res = await createDie(validDie)

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            name: "TRP-TI-P42-104-C2",
            kind: "C",
            piecesPerStroke: 2,
            speedGpm: null,
            notes: null,
            isActive: true
        })
    })

    it("creates an LR die", async () => {
        const res = await createDie(lrDie)

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({ kind: "LR", piecesPerStroke: 1 })
    })

    it("returns 400 with every missing field", async () => {
        const res = await createDie({})

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Name is required", path: "name" },
            { code: "invalid_value", msg: "Kind is required", path: "kind" },
            { code: "invalid_value", msg: "Pieces per stroke is required", path: "piecesPerStroke" }
        ])
    })

    it("rejects a name that is not a string or is empty", async () => {
        const number = await createDie({ ...validDie, name: 123 })
        const empty = await createDie({ ...validDie, name: "   " })

        expect(number.body.errors).toEqual([
            { code: "invalid_value", msg: "Name must be a string", path: "name" }
        ])
        expect(empty.body.errors).toEqual([
            { code: "invalid_value", msg: "Name cannot be empty", path: "name" }
        ])
    })

    it("accepts a name of 80 characters and rejects one of 81", async () => {
        const longest = await createDie({ ...validDie, name: "A".repeat(80) })
        const tooLong = await createDie({ ...validDie, name: "B".repeat(81) })

        expect(longest.status).toBe(201)
        expect(tooLong.status).toBe(400)
        expect(tooLong.body.errors).toEqual([
            { code: "invalid_value", msg: "Name must be up to 80 characters", path: "name" }
        ])
    })

    it("trims and uppercases the name", async () => {
        const res = await createDie({ ...validDie, name: "  trp-lw-nca-225_226-lr  " })

        expect(res.body.data.name).toBe("TRP-LW-NCA-225_226-LR")
    })

    it("keeps one space for each run in the name and rejects other characters", async () => {
        const saved = await createDie({ ...validDie, name: "trp-ed-vol  501_601-lr" })
        const star = await createDie({ ...validDie, name: "TRP ★" })

        expect(saved.body.data.name).toBe("TRP-ED-VOL 501_601-LR")
        expect(star.status).toBe(400)
        expect(star.body.errors).toEqual([
            {
                code: "invalid_value",
                msg: "Name can only have letters, numbers, spaces and _ . - /",
                path: "name"
            }
        ])
    })

    it("returns 409 when the name already exists, ignoring case", async () => {
        await createDie(validDie)

        const res = await createDie({ ...validDie, name: "trp-ti-p42-104-c2" })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "name_taken", msg: "Name already exists", path: "name" }
        ])
    })

    it("rejects a kind other than LR or C", async () => {
        const lowercase = await createDie({ ...validDie, kind: "c" })
        const typed = await createDie({ ...validDie, kind: "C2" })

        expect(lowercase.status).toBe(400)
        expect(typed.body.errors).toEqual([
            { code: "invalid_value", msg: "Kind must be LR or C", path: "kind" }
        ])
    })

    it("accepts 1, 2 or 4 pieces per stroke on a C die", async () => {
        const one = await createDie({ ...validDie, name: "D-C1", piecesPerStroke: 1 })
        const two = await createDie({ ...validDie, name: "D-C2", piecesPerStroke: 2 })
        const four = await createDie({ ...validDie, name: "D-C4", piecesPerStroke: 4 })

        expect([one.status, two.status, four.status]).toEqual([201, 201, 201])
    })

    it("rejects pieces per stroke other than 1, 2 or 4", async () => {
        for (const piecesPerStroke of [0, 3, 8, 16, 2.5, "2", null]) {
            const res = await createDie({ ...validDie, piecesPerStroke })

            expect(res.status).toBe(400)
            expect(res.body.errors).toEqual([
                {
                    code: "invalid_value",
                    msg: "Pieces per stroke must be 1, 2 or 4",
                    path: "piecesPerStroke"
                }
            ])
        }
    })

    it("rejects an LR die with more than 1 piece per stroke", async () => {
        const res = await createDie({ ...lrDie, piecesPerStroke: 2 })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "invalid_value",
                msg: "An LR die makes 1 piece per stroke of each side",
                path: "piecesPerStroke"
            }
        ])
    })

    it("saves the speed, or null when it is missing or null", async () => {
        const speed = await createDie({ ...validDie, name: "D-1", speedGpm: 35 })
        const missing = await createDie({ ...validDie, name: "D-2" })
        const empty = await createDie({ ...validDie, name: "D-3", speedGpm: null })

        expect(speed.body.data.speedGpm).toBe(35)
        expect(missing.body.data.speedGpm).toBeNull()
        expect(empty.body.data.speedGpm).toBeNull()
    })

    it("rejects a speed that is not a whole number from 1 to 2000", async () => {
        for (const speedGpm of [0, 2001, 12.5, "35"]) {
            const res = await createDie({ ...validDie, speedGpm })

            expect(res.status).toBe(400)
            expect(res.body.errors).toEqual([
                {
                    code: "invalid_value",
                    msg: "Speed must be a whole number from 1 to 2000",
                    path: "speedGpm"
                }
            ])
        }
    })

    it("saves the notes trimmed, and empty notes as null", async () => {
        const trimmed = await createDie({ ...validDie, name: "D-1", notes: "  Revisar guías  " })
        const empty = await createDie({ ...validDie, name: "D-2", notes: "   " })

        expect(trimmed.body.data.notes).toBe("Revisar guías")
        expect(empty.body.data.notes).toBeNull()
    })

    it("rejects notes longer than 255 characters", async () => {
        const res = await createDie({ ...validDie, notes: "a".repeat(256) })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Notes must be up to 255 characters", path: "notes" }
        ])
    })

    it("creates an inactive die when isActive is false, and rejects a non-boolean", async () => {
        const inactive = await createDie({ ...validDie, isActive: false })
        const invalid = await createDie({ ...validDie, name: "D-2", isActive: "false" })

        expect(inactive.body.data.isActive).toBe(false)
        expect(invalid.body.errors).toEqual([
            { code: "invalid_value", msg: "isActive must be true or false", path: "isActive" }
        ])
    })

    it("ignores fields it does not accept", async () => {
        const res = await createDie({ ...validDie, id: 500, presses: [4, 5] })

        expect(res.body.data.id).toBe(1)
        expect(res.body.data.presses).toEqual([])
    })
})

describe("GET /api/dies", () => {
    it("returns an empty list with its meta", async () => {
        const res = await request(server).get("/api/dies")

        expect(res.status).toBe(200)
        expect(res.body).toEqual({
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
    })

    it("returns the dies in name order, leaving out the inactive ones", async () => {
        await createDie({ ...validDie, name: "TRP-C" })
        await createDie({ ...validDie, name: "TRP-A" })
        await createDie({ ...validDie, name: "TRP-B", isActive: false })

        const res = await request(server).get("/api/dies")

        expect(names(res)).toEqual(["TRP-A", "TRP-C"])
        expect(res.body.meta.total).toBe(2)
    })

    it("includes the inactive dies when includeInactive is true", async () => {
        await createDie({ ...validDie, name: "TRP-A" })
        await createDie({ ...validDie, name: "TRP-B", isActive: false })

        const res = await request(server).get("/api/dies?includeInactive=true")

        expect(names(res)).toEqual(["TRP-A", "TRP-B"])
    })

    it("paginates with page and limit", async () => {
        for (let i = 1; i <= 5; i++) {
            await createDie({ ...validDie, name: `TRP-${i}` })
        }

        const res = await request(server).get("/api/dies?page=2&limit=2")

        expect(names(res)).toEqual(["TRP-3", "TRP-4"])
        expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 })
    })

    it("gives the last page for a page past it", async () => {
        for (let i = 1; i <= 5; i++) {
            await createDie({ ...validDie, name: `TRP-${i}` })
        }

        const res = await request(server).get("/api/dies?page=9&limit=2")

        expect(names(res)).toEqual(["TRP-5"])
        expect(res.body.meta).toEqual({ page: 3, limit: 2, total: 5, totalPages: 3 })
    })

    it("returns 400 for an invalid page or includeInactive", async () => {
        const page = await request(server).get("/api/dies?page=0")
        const inactive = await request(server).get("/api/dies?includeInactive=yes")

        expect(page.body.errors[0].path).toBe("page")
        expect(inactive.body.errors[0].path).toBe("includeInactive")
    })
})

describe("GET /api/dies?search=", () => {
    async function search(query: string) {
        return request(server).get(`/api/dies?${query}`)
    }

    beforeEach(async () => {
        await createDie({ ...lrDie, name: "TRP-LW-NCA-225_226-LR" })
        await createDie({ ...lrDie, name: "TRP-CO-NCA-2022-LR" })
        await createDie({ ...validDie, name: "TRP-TI-P42-104-C2" })
        await createDie({ ...validDie, name: "TRP-ED-NCA-9000-C4", isActive: false })
    })

    it("finds dies by part of the name, ignoring case", async () => {
        const res = await search("search=nca")

        expect(res.status).toBe(200)
        expect(names(res)).toEqual(["TRP-CO-NCA-2022-LR", "TRP-LW-NCA-225_226-LR"])
    })

    it("leaves out the inactive matches unless includeInactive is true", async () => {
        const res = await search("search=nca&includeInactive=true")

        expect(names(res)).toEqual([
            "TRP-CO-NCA-2022-LR",
            "TRP-ED-NCA-9000-C4",
            "TRP-LW-NCA-225_226-LR"
        ])
    })

    it("trims the search and returns everything for an empty one", async () => {
        const trimmed = await search("search=%20%20p42%20%20")
        const empty = await search("search=%20%20")

        expect(names(trimmed)).toEqual(["TRP-TI-P42-104-C2"])
        expect(empty.body.meta.total).toBe(3)
    })

    it("treats _ as a plain character, not a wildcard", async () => {
        const res = await search("search=5_2")

        expect(names(res)).toEqual(["TRP-LW-NCA-225_226-LR"])
    })

    it("finds dies by part of a part number code", async () => {
        await request(server)
            .post("/api/part-numbers")
            .send({ code: "8853226", name: "Soporte der", dieId: 1, position: "right" })
        await request(server)
            .post("/api/part-numbers")
            .send({ code: "T15-DC-0104", name: "Brazo", dieId: 3, position: "center" })

        const lr = await search("search=53226")
        const c = await search("search=dc-01")

        expect(names(lr)).toEqual(["TRP-LW-NCA-225_226-LR"])
        expect(lr.body.data[0].partNumbers).toHaveLength(1)
        expect(names(c)).toEqual(["TRP-TI-P42-104-C2"])
    })

    it("leaves out an inactive die found by a part number code", async () => {
        await request(server)
            .post("/api/part-numbers")
            .send({ code: "T15-DC-0104", name: "Brazo", dieId: 3, position: "center" })
        await Die.update({ isActive: false }, { where: { id: 3 } })

        const active = await search("search=dc-01")
        const all = await search("search=dc-01&includeInactive=true")

        expect(active.body.meta.total).toBe(0)
        expect(names(all)).toEqual(["TRP-TI-P42-104-C2"])
    })

    it("returns 400 for a search longer than 80 characters", async () => {
        const res = await search(`search=${"a".repeat(81)}`)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Search must be up to 80 characters", path: "search" }
        ])
    })
})

describe("GET /api/dies/:id", () => {
    it("returns the die, even an inactive one", async () => {
        await createDie({ ...validDie, isActive: false })

        const res = await request(server).get("/api/dies/1")

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ name: "TRP-TI-P42-104-C2", isActive: false })
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server).get("/api/dies/99")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "die_not_found", msg: "Die not found" }])
    })

    it("returns 400 for an invalid id", async () => {
        const res = await request(server).get("/api/dies/abc")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ code: "invalid_value", msg: "Invalid ID", path: "id" }])
    })
})

describe("PUT /api/dies/:id", () => {
    const update = {
        name: "TRP-ED-WL-4000-C4",
        kind: "C",
        piecesPerStroke: 4,
        speedGpm: 40,
        notes: "Se corrigió el tipo",
        isActive: true
    }

    it("updates the die", async () => {
        await createDie(validDie)

        const res = await request(server).put("/api/dies/1").send(update)

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject(update)
    })

    it("changes a die from C to LR", async () => {
        await createDie(validDie)

        const res = await request(server)
            .put("/api/dies/1")
            .send({ ...lrDie, isActive: true })

        expect(res.body.data).toMatchObject({ kind: "LR", piecesPerStroke: 1 })
    })

    it("deactivates the die and clears the speed and notes that are not sent", async () => {
        await createDie({ ...validDie, speedGpm: 30, notes: "Nota" })

        const res = await request(server)
            .put("/api/dies/1")
            .send({ ...validDie, isActive: false })

        expect(res.body.data).toMatchObject({ isActive: false, speedGpm: null, notes: null })
    })

    it("returns 400 when isActive or the kind is missing", async () => {
        await createDie(validDie)

        const res = await request(server)
            .put("/api/dies/1")
            .send({ name: validDie.name, piecesPerStroke: 2 })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Kind is required", path: "kind" },
            { code: "invalid_value", msg: "isActive is required", path: "isActive" }
        ])
    })

    it("returns 409 when the name belongs to another die", async () => {
        await createDie(validDie)
        await createDie(lrDie)

        const res = await request(server)
            .put("/api/dies/2")
            .send({ ...lrDie, name: "trp-ti-p42-104-c2", isActive: true })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "name_taken", msg: "Name already exists", path: "name" }
        ])
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server)
            .put("/api/dies/99")
            .send({ ...validDie, isActive: true })

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "die_not_found", msg: "Die not found" }])
    })
})

describe("part numbers of a die", () => {
    async function addPart(code: string, dieId: number, position: string) {
        return request(server)
            .post("/api/part-numbers")
            .send({ code, name: `Pieza ${code}`, dieId, position })
    }

    it("returns a new die with no part numbers", async () => {
        const res = await createDie(validDie)

        expect(res.body.data.partNumbers).toEqual([])
    })

    it("returns the part numbers of each die, left before right", async () => {
        await createDie(lrDie)
        await createDie(validDie)
        await addPart("ESB3004D-AA", 1, "right")
        await addPart("ESB3004I-AA", 1, "left")
        await addPart("T15-DC-0104", 2, "center")

        const list = await request(server).get("/api/dies")
        const detail = await request(server).get("/api/dies/1")

        const lr = list.body.data.find((d: { id: number }) => d.id === 1)
        expect(lr.partNumbers.map((p: { code: string }) => p.code)).toEqual([
            "ESB3004I-AA",
            "ESB3004D-AA"
        ])
        expect(detail.body.data.partNumbers[0]).toMatchObject({
            code: "ESB3004I-AA",
            position: "left",
            isActive: true
        })
    })

    it("returns 409 when the kind changes and the die has part numbers", async () => {
        await createDie(validDie)
        await addPart("T15-DC-0104", 1, "center")

        const res = await request(server)
            .put("/api/dies/1")
            .send({ ...lrDie, name: validDie.name, isActive: true })

        // From C2 to LR: the pieces per stroke change too, and both are said
        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "die_kind_fixed",
                msg: "Kind cannot change: the die has part numbers",
                path: "kind"
            },
            {
                code: "die_pieces_fixed",
                msg: "Pieces per stroke cannot change: the die has part numbers",
                path: "piecesPerStroke"
            }
        ])
    })

    it("returns 409 when the pieces per stroke change and the die has part numbers", async () => {
        await createDie(validDie)
        await addPart("T15-DC-0104", 1, "center")

        const res = await request(server)
            .put("/api/dies/1")
            .send({ ...validDie, piecesPerStroke: 4, isActive: true })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "die_pieces_fixed",
                msg: "Pieces per stroke cannot change: the die has part numbers",
                path: "piecesPerStroke"
            }
        ])
        const die = await request(server).get("/api/dies/1")
        expect(die.body.data.piecesPerStroke).toBe(validDie.piecesPerStroke)
    })

    it("still changes the rest of a die with part numbers", async () => {
        await createDie(validDie)
        await addPart("T15-DC-0104", 1, "center")

        const res = await request(server)
            .put("/api/dies/1")
            .send({ ...validDie, speedGpm: 40, notes: "Afilado", isActive: true })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ speedGpm: 40, notes: "Afilado" })
    })

    it("changes the pieces per stroke of a die without part numbers", async () => {
        await createDie(validDie)

        const res = await request(server)
            .put("/api/dies/1")
            .send({ ...validDie, piecesPerStroke: 4, isActive: true })

        expect(res.status).toBe(200)
        expect(res.body.data.piecesPerStroke).toBe(4)
    })
})

describe("material of a die", () => {
    beforeEach(async () => {
        await Material.truncate({ cascade: true, restartIdentity: true })
        await Material.create({ code: "AC-CMAL3004LR" })
        await Material.create({ code: "AC-CMAL0203LR" })
        await Material.create({ code: "AC-VIEJO", isActive: false })
    })

    it("creates a die with its material", async () => {
        const res = await createDie({ ...lrDie, materialId: 1 })

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            materialId: 1,
            material: { id: 1, code: "AC-CMAL3004LR", isActive: true }
        })
    })

    it("creates a die without material, which is optional for now", async () => {
        const res = await createDie(lrDie)

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({ materialId: null, material: null })
    })

    it("returns 409 when another die has the material", async () => {
        await createDie({ ...lrDie, materialId: 1 })
        const res = await createDie({ ...validDie, materialId: 1 })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "material_of_another_die",
                msg: "Material belongs to another die",
                path: "materialId",
                details: { dieId: 1, dieName: "TRP-CO-ALB-3004-LR" }
            }
        ])
    })

    it.each([
        [99, "material_does_not_exist"],
        [3, "material_inactive"]
    ])("returns 400 for material %s", async (materialId, code) => {
        const res = await createDie({ ...lrDie, materialId })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([expect.objectContaining({ code, path: "materialId" })])
    })

    it.each(["1", 0, 1.5, true])("returns 400 for a materialId like %p", async (materialId) => {
        const res = await createDie({ ...lrDie, materialId })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "invalid_value",
                msg: "Material must be a valid id or null",
                path: "materialId"
            }
        ])
    })

    it("keeps the material when an edit leaves it out, and takes it away with null", async () => {
        await createDie({ ...lrDie, materialId: 1 })
        const kept = await request(server)
            .put("/api/dies/1")
            .send({ ...lrDie, isActive: true })
        const removed = await request(server)
            .put("/api/dies/1")
            .send({ ...lrDie, isActive: true, materialId: null })

        expect(kept.body.data).toMatchObject({ materialId: 1 })
        expect(removed.body.data).toMatchObject({ materialId: null, material: null })
    })

    it("changes the material, and keeps one that was deactivated after", async () => {
        await createDie({ ...lrDie, materialId: 1 })
        const changed = await request(server)
            .put("/api/dies/1")
            .send({ ...lrDie, isActive: true, materialId: 2 })
        await Material.update({ isActive: false }, { where: { id: 2 } })
        const kept = await request(server)
            .put("/api/dies/1")
            .send({ ...lrDie, isActive: true, materialId: 2 })

        expect(changed.body.data).toMatchObject({ materialId: 2 })
        expect(kept.status).toBe(200)
    })

    it("frees the material for another die once it is changed", async () => {
        await createDie({ ...lrDie, materialId: 1 })
        await request(server)
            .put("/api/dies/1")
            .send({ ...lrDie, isActive: true, materialId: 2 })
        const res = await createDie({ ...validDie, materialId: 1 })

        expect(res.status).toBe(201)
    })

    it("shows the material in the list and the detail", async () => {
        await createDie({ ...lrDie, materialId: 1 })

        const list = await request(server).get("/api/dies")
        const detail = await request(server).get("/api/dies/1")

        expect(list.body.data[0].material).toEqual({ id: 1, code: "AC-CMAL3004LR", isActive: true })
        expect(detail.body.data.material).toEqual({
            id: 1,
            code: "AC-CMAL3004LR",
            isActive: true
        })
    })

    it("sorts by material, dies without one last either way", async () => {
        await createDie({ ...lrDie, materialId: 1 })
        await createDie({ ...validDie, materialId: 2 })
        await createDie({ name: "TRP-ZZ-SIN-C1", kind: "C", piecesPerStroke: 1 })

        const up = await request(server).get("/api/dies?sort=material&direction=asc")
        const down = await request(server).get("/api/dies?sort=material&direction=desc")

        expect(names(up)).toEqual(["TRP-TI-P42-104-C2", "TRP-CO-ALB-3004-LR", "TRP-ZZ-SIN-C1"])
        expect(names(down)).toEqual(["TRP-CO-ALB-3004-LR", "TRP-TI-P42-104-C2", "TRP-ZZ-SIN-C1"])
    })
})

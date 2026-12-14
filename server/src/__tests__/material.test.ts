import type { Response } from "supertest"
import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import Die from "../models/Die.model"

beforeAll(async () => {
    await db.sync({ force: true })
    await signIn()
})

beforeEach(async () => {
    await Material.truncate({ cascade: true, restartIdentity: true })
})

afterAll(async () => {
    await db.close()
})

const validMaterial = { code: "AC-CMAL3004LR" }

async function createMaterial(body: object) {
    return request(server).post("/api/materials").send(body)
}

describe("POST /api/materials", () => {
    it("creates a material and returns 201", async () => {
        const res = await createMaterial(validMaterial)

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            code: "AC-CMAL3004LR",
            description: null,
            isActive: true
        })
    })

    it("returns 400 when the code is missing", async () => {
        const res = await createMaterial({})

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Code is required", path: "code" }
        ])
    })

    it("rejects a code that is not a string", async () => {
        const res = await createMaterial({ code: 123 })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Code must be a string", path: "code" }
        ])
    })

    it("rejects an empty code", async () => {
        const res = await createMaterial({ code: "   " })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Code cannot be empty", path: "code" }
        ])
    })

    it("rejects a code longer than 50 characters", async () => {
        const res = await createMaterial({ code: "A".repeat(51) })

        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("code")
    })

    it("trims and uppercases the code", async () => {
        const res = await createMaterial({ code: " ac-cmal3004lr " })

        expect(res.body.data.code).toBe("AC-CMAL3004LR")
    })

    it("keeps the signs real codes bring, with one space for each run", async () => {
        const res = await createMaterial({ code: "ac 4001800_00037   28.1/2-b" })

        expect(res.status).toBe(201)
        expect(res.body.data.code).toBe("AC 4001800_00037 28.1/2-B")
    })

    it("counts the length once the spaces are one", async () => {
        const res = await createMaterial({ code: `A${" ".repeat(60)}B` })

        expect(res.status).toBe(201)
        expect(res.body.data.code).toBe("A B")
    })

    it.each([
        ["an emoji", "AC-CMAL😀"],
        ["an accent", "ÁCERO"],
        ["an Ñ", "AÑO"],
        ["an invisible space", "AC\u200BCMAL"],
        ["a tab", "AC\tCMAL"],
        ["another sign", "AC#1"],
        ["a letter the uppercase would change", "straße"]
    ])("rejects a code with %s", async (_, code) => {
        const res = await createMaterial({ code })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "invalid_value",
                msg: "Code can only have letters, numbers, spaces and _ . - /",
                path: "code"
            }
        ])
    })

    it("rejects a code with only signs", async () => {
        const res = await createMaterial({ code: "-_./" })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Code must have a letter or a number", path: "code" }
        ])
    })

    it("returns 409 when the code already exists, ignoring case", async () => {
        await createMaterial(validMaterial)
        const res = await createMaterial({ code: "ac-cmal3004lr" })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "code_taken", msg: "Code already exists", path: "code" }
        ])
    })

    it("saves the description trimmed", async () => {
        const res = await createMaterial({ ...validMaterial, description: "  Acero rolado  " })

        expect(res.body.data.description).toBe("Acero rolado")
    })

    it("saves an empty or null description as null", async () => {
        const empty = await createMaterial({ code: "A-1", description: "   " })
        const nulled = await createMaterial({ code: "A-2", description: null })

        expect(empty.body.data.description).toBeNull()
        expect(nulled.body.data.description).toBeNull()
    })

    it("rejects a description longer than 255 characters", async () => {
        const res = await createMaterial({ ...validMaterial, description: "a".repeat(256) })

        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("description")
    })

    it("creates an inactive material when isActive is false", async () => {
        const res = await createMaterial({ ...validMaterial, isActive: false })

        expect(res.body.data.isActive).toBe(false)
    })

    it("rejects an isActive that is not a boolean", async () => {
        const res = await createMaterial({ ...validMaterial, isActive: "false" })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "isActive must be true or false", path: "isActive" }
        ])
    })

    it("ignores fields it does not accept", async () => {
        const res = await createMaterial({ ...validMaterial, id: 500, createdAt: "2001-01-01" })

        expect(res.body.data.id).toBe(1)
        expect(res.body.data.createdAt).not.toContain("2001")
    })
})

describe("GET /api/materials", () => {
    it("returns an empty list with its meta", async () => {
        const res = await request(server).get("/api/materials")

        expect(res.status).toBe(200)
        expect(res.body).toEqual({
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
    })

    it("returns the materials in code order", async () => {
        for (const code of ["C-1", "A-1", "B-1"]) {
            await createMaterial({ code })
        }

        const res = await request(server).get("/api/materials")

        expect(res.body.data.map((m: { code: string }) => m.code)).toEqual(["A-1", "B-1", "C-1"])
    })

    it("leaves out the inactive materials", async () => {
        await createMaterial({ code: "A-1" })
        await createMaterial({ code: "B-1", isActive: false })

        const res = await request(server).get("/api/materials")

        expect(res.body.data.map((m: { code: string }) => m.code)).toEqual(["A-1"])
        expect(res.body.meta.total).toBe(1)
    })

    it("includes the inactive materials when includeInactive is true", async () => {
        await createMaterial({ code: "A-1" })
        await createMaterial({ code: "B-1", isActive: false })

        const res = await request(server).get("/api/materials?includeInactive=true")

        expect(res.body.data.map((m: { code: string }) => m.code)).toEqual(["A-1", "B-1"])
    })

    it("paginates with page and limit", async () => {
        for (let i = 1; i <= 5; i++) {
            await createMaterial({ code: `M-${i}` })
        }

        const res = await request(server).get("/api/materials?page=2&limit=2")

        expect(res.body.data.map((m: { code: string }) => m.code)).toEqual(["M-3", "M-4"])
        expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 })
    })

    it("gives the last page for a page past it", async () => {
        for (let i = 1; i <= 5; i++) {
            await createMaterial({ code: `M-${i}` })
        }

        const res = await request(server).get("/api/materials?page=9&limit=2")

        expect(res.body.data.map((m: { code: string }) => m.code)).toEqual(["M-5"])
        expect(res.body.meta).toEqual({ page: 3, limit: 2, total: 5, totalPages: 3 })
    })

    it("answers page 1 for an empty list asked for a later page", async () => {
        const res = await request(server).get("/api/materials?page=4")

        expect(res.body).toEqual({
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
    })

    it("returns 400 for an invalid page", async () => {
        const res = await request(server).get("/api/materials?page=0")

        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("page")
    })

    it("returns 400 for an invalid includeInactive", async () => {
        const res = await request(server).get("/api/materials?includeInactive=yes")

        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("includeInactive")
    })
})

describe("GET /api/materials coilCount", () => {
    let folio = 9000

    async function createCoil(materialId: number) {
        folio += 1
        const res = await request(server)
            .post("/api/coils")
            .send({
                folio,
                materialId,
                invoice: "F-1",
                coilNumber: `R-${folio}`,
                weightKg: 1000,
                widthMm: 475,
                thicknessMm: 1.75,
                feedMm: 260
            })
        return res.body.data.id as number
    }

    const countsByCode = (res: Response) =>
        Object.fromEntries(
            res.body.data.map((m: { code: string; coilCount: number }) => [m.code, m.coilCount])
        )

    it("counts the coils of each material, leaving out the inactive ones", async () => {
        const withCoils = (await createMaterial({ code: "A-1" })).body.data.id
        await createMaterial({ code: "B-1" })
        await createCoil(withCoils)
        await createCoil(withCoils)
        const inactive = await createCoil(withCoils)
        await request(server).patch(`/api/coils/${inactive}/deactivate`).send({ reason: "Oxidado" })

        const res = await request(server).get("/api/materials")

        expect(countsByCode(res)).toEqual({ "A-1": 2, "B-1": 0 })
    })

    it("keeps the count with a search, a page and the inactive materials", async () => {
        const active = (await createMaterial({ code: "A-1" })).body.data.id
        await createCoil(active)
        await createMaterial({ code: "B-1" })
        const material = (await createMaterial({ code: "C-1" })).body.data.id
        await createCoil(material)
        await request(server)
            .put(`/api/materials/${material}`)
            .send({ code: "C-1", isActive: false })

        const searched = await request(server).get("/api/materials?search=a-")
        const paged = await request(server).get(
            "/api/materials?includeInactive=true&page=2&limit=2"
        )

        expect(countsByCode(searched)).toEqual({ "A-1": 1 })
        expect(countsByCode(paged)).toEqual({ "C-1": 1 })
    })
})

describe("GET /api/materials?search=", () => {
    const codes = (res: Response) => res.body.data.map((m: { code: string }) => m.code)

    async function search(query: string) {
        return request(server).get(`/api/materials?${query}`)
    }

    beforeEach(async () => {
        await createMaterial({ code: "AC-CMAL3004LR", description: "Rolado en frío" })
        await createMaterial({ code: "AC-CMAL0203LR" })
        await createMaterial({ code: "AC-GALV0254", description: "Galvanizado G90" })
        await createMaterial({ code: "AC-CMAL1506LR", isActive: false })
    })

    it("finds materials by part of the code, ignoring case", async () => {
        const res = await search("search=cmal")

        expect(res.status).toBe(200)
        expect(codes(res)).toEqual(["AC-CMAL0203LR", "AC-CMAL3004LR"])
    })

    it("finds materials by part of the description, ignoring case", async () => {
        const res = await search("search=GALVANIZADO")

        expect(codes(res)).toEqual(["AC-GALV0254"])
    })

    it("counts only the matches in meta", async () => {
        const res = await search("search=cmal&limit=1")

        expect(res.body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 })
    })

    it("leaves out the inactive matches unless includeInactive is true", async () => {
        const res = await search("search=cmal&includeInactive=true")

        expect(codes(res)).toEqual(["AC-CMAL0203LR", "AC-CMAL1506LR", "AC-CMAL3004LR"])
    })

    it("trims the search", async () => {
        const res = await search("search=%20%200254%20%20")

        expect(codes(res)).toEqual(["AC-GALV0254"])
    })

    it("returns every material for an empty search", async () => {
        const res = await search("search=%20%20")

        expect(res.body.meta.total).toBe(3)
    })

    it("returns an empty list when nothing matches", async () => {
        const res = await search("search=xyz")

        expect(res.status).toBe(200)
        expect(res.body).toEqual({
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
    })

    it("treats % and _ as plain characters, not wildcards", async () => {
        // A code cannot carry %, but a description can
        await createMaterial({ code: "AC_50", description: "50% más duro" })
        await createMaterial({ code: "AC-60" })

        const percent = await search("search=%25")
        const underscore = await search("search=_")

        expect(codes(percent)).toEqual(["AC_50"])
        expect(codes(underscore)).toEqual(["AC_50"])
    })

    it("returns 400 for a search longer than 50 characters", async () => {
        const res = await search(`search=${"a".repeat(51)}`)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Search must be up to 50 characters", path: "search" }
        ])
    })

    it("returns 400 when search is sent more than once", async () => {
        const res = await search("search=a&search=b")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Search must be a string", path: "search" }
        ])
    })
})

describe("GET /api/materials/:id", () => {
    it("returns the material", async () => {
        await createMaterial(validMaterial)

        const res = await request(server).get("/api/materials/1")

        expect(res.status).toBe(200)
        expect(res.body.data.code).toBe("AC-CMAL3004LR")
    })

    it("returns an inactive material too", async () => {
        await createMaterial({ ...validMaterial, isActive: false })

        const res = await request(server).get("/api/materials/1")

        expect(res.status).toBe(200)
        expect(res.body.data.isActive).toBe(false)
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server).get("/api/materials/99")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "material_not_found", msg: "Material not found" }])
    })

    it("returns 400 for an invalid id", async () => {
        const res = await request(server).get("/api/materials/abc")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ code: "invalid_value", msg: "Invalid ID", path: "id" }])
    })
})

describe("PUT /api/materials/:id", () => {
    const update = { code: "AC-CMAL0203LR", description: "Otro acero", isActive: true }

    it("updates the material", async () => {
        await createMaterial(validMaterial)

        const res = await request(server).put("/api/materials/1").send(update)

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject(update)
    })

    it("deactivates the material", async () => {
        await createMaterial(validMaterial)

        const res = await request(server)
            .put("/api/materials/1")
            .send({ ...validMaterial, isActive: false })

        expect(res.body.data.isActive).toBe(false)
    })

    it("clears the description when it is not sent", async () => {
        await createMaterial({ ...validMaterial, description: "Acero rolado" })

        const res = await request(server)
            .put("/api/materials/1")
            .send({ ...validMaterial, isActive: true })

        expect(res.body.data.description).toBeNull()
    })

    it("returns 400 when isActive is missing", async () => {
        await createMaterial(validMaterial)

        const res = await request(server).put("/api/materials/1").send(validMaterial)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "isActive is required", path: "isActive" }
        ])
    })

    it("keeps its own code", async () => {
        await createMaterial(validMaterial)

        const res = await request(server)
            .put("/api/materials/1")
            .send({ ...validMaterial, description: "Acero rolado", isActive: true })

        expect(res.status).toBe(200)
    })

    it("returns 409 when the code belongs to another material", async () => {
        await createMaterial(validMaterial)
        await createMaterial({ code: "AC-CMAL0203LR" })

        const res = await request(server)
            .put("/api/materials/2")
            .send({ code: "ac-cmal3004lr", isActive: true })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "code_taken", msg: "Code already exists", path: "code" }
        ])
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server).put("/api/materials/99").send(update)

        expect(res.status).toBe(404)
    })
})

describe("DELETE /api/materials/:id", () => {
    it("does not exist: materials are deactivated, never deleted", async () => {
        await createMaterial(validMaterial)

        const res = await request(server).delete("/api/materials/1")

        expect(res.status).toBe(404)
        expect(await Material.count()).toBe(1)
    })
})

describe("die of a material", () => {
    const codes = (res: Response) =>
        res.body.data.map((material: { code: string }) => material.code)

    beforeEach(async () => {
        await createMaterial(validMaterial)
        await createMaterial({ code: "AC-CMAL0203LR" })
        await createMaterial({ code: "AC-GALV-1.2" })
        await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", materialId: 1 })
        await Die.create({ name: "TRP-LW-NCA-225_226-LR", kind: "LR", materialId: 2 })
    })

    it("says which die each material is for, or none", async () => {
        const list = await request(server).get("/api/materials")
        const detail = await request(server).get("/api/materials/1")

        expect(list.body.data.map((material: { die: unknown }) => material.die)).toEqual([
            { id: 2, name: "TRP-LW-NCA-225_226-LR", isActive: true },
            { id: 1, name: "TRP-CO-ALB-3004-LR", isActive: true },
            null
        ])
        expect(detail.body.data.die).toEqual({ id: 1, name: "TRP-CO-ALB-3004-LR", isActive: true })
    })

    it("creates a material without die: the die picks it", async () => {
        const res = await createMaterial({ code: "AC-NUEVO" })

        expect(res.body.data.die).toBeNull()
    })

    it("keeps its die when it is edited", async () => {
        const res = await request(server)
            .put("/api/materials/1")
            .send({ code: "AC-CMAL3004LR", description: "Rolado", isActive: true })

        expect(res.body.data.die).toMatchObject({ id: 1 })
    })

    it("sorts by die, materials without one last either way", async () => {
        const up = await request(server).get("/api/materials?sort=die&direction=asc")
        const down = await request(server).get("/api/materials?sort=die&direction=desc")

        expect(codes(up)).toEqual(["AC-CMAL3004LR", "AC-CMAL0203LR", "AC-GALV-1.2"])
        expect(codes(down)).toEqual(["AC-CMAL0203LR", "AC-CMAL3004LR", "AC-GALV-1.2"])
    })
})

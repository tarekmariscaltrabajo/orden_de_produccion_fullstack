import request from "supertest"
import server from "../server"
import db from "../config/db"
import PartNumber from "../models/PartNumber.model"

beforeAll(async () => {
    await db.sync({ force: true })
})

beforeEach(async () => {
    await PartNumber.truncate({ cascade: true, restartIdentity: true })
})

afterAll(async () => {
    await db.close()
})

const validPart = { code: "52011-LH", name: "Soporte izquierdo" }

async function createPart(body: object) {
    return request(server).post("/api/part-numbers").send(body)
}

const codes = (res: request.Response) => res.body.data.map((p: { code: string }) => p.code)

describe("POST /api/part-numbers", () => {
    it("creates a part number and returns 201", async () => {
        const res = await createPart(validPart)

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            code: "52011-LH",
            name: "Soporte izquierdo",
            notes: null,
            isActive: true
        })
    })

    it("returns 400 with every missing field", async () => {
        const res = await createPart({})

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { msg: "Code is required", path: "code" },
            { msg: "Name is required", path: "name" }
        ])
    })

    it("rejects a code or a name that is not a string", async () => {
        const res = await createPart({ code: 123, name: 456 })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { msg: "Code must be a string", path: "code" },
            { msg: "Name must be a string", path: "name" }
        ])
    })

    it("rejects an empty code or name", async () => {
        const res = await createPart({ code: "   ", name: "   " })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { msg: "Code cannot be empty", path: "code" },
            { msg: "Name cannot be empty", path: "name" }
        ])
    })

    it("rejects a code longer than 50 characters", async () => {
        const res = await createPart({ ...validPart, code: "A".repeat(51) })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ msg: "Code must be up to 50 characters", path: "code" }])
    })

    it("accepts a name of 150 characters and rejects one of 151", async () => {
        const longest = await createPart({ code: "A-1", name: "a".repeat(150) })
        const tooLong = await createPart({ code: "A-2", name: "a".repeat(151) })

        expect(longest.status).toBe(201)
        expect(tooLong.status).toBe(400)
        expect(tooLong.body.errors).toEqual([
            { msg: "Name must be up to 150 characters", path: "name" }
        ])
    })

    it("trims and uppercases the code, and trims the name", async () => {
        const res = await createPart({ code: " 52011-lh ", name: "  Soporte izquierdo  " })

        expect(res.body.data.code).toBe("52011-LH")
        expect(res.body.data.name).toBe("Soporte izquierdo")
    })

    it("keeps the case of the name", async () => {
        const res = await createPart({ ...validPart, name: "Soporte IZQ de lámina" })

        expect(res.body.data.name).toBe("Soporte IZQ de lámina")
    })

    it("returns 409 when the code already exists, ignoring case", async () => {
        await createPart(validPart)
        const res = await createPart({ code: "52011-lh", name: "Otra pieza" })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([{ msg: "Code already exists", path: "code" }])
    })

    it("allows two part numbers with the same name", async () => {
        await createPart(validPart)
        const res = await createPart({ code: "52012-LH", name: validPart.name })

        expect(res.status).toBe(201)
    })

    it("saves the notes trimmed", async () => {
        const res = await createPart({ ...validPart, notes: "  Va en caja azul  " })

        expect(res.body.data.notes).toBe("Va en caja azul")
    })

    it("saves empty or null notes as null", async () => {
        const empty = await createPart({ code: "A-1", name: "Pieza", notes: "   " })
        const nulled = await createPart({ code: "A-2", name: "Pieza", notes: null })

        expect(empty.body.data.notes).toBeNull()
        expect(nulled.body.data.notes).toBeNull()
    })

    it("rejects notes that are not a string or longer than 255 characters", async () => {
        const number = await createPart({ ...validPart, notes: 5 })
        const tooLong = await createPart({ ...validPart, notes: "a".repeat(256) })

        expect(number.body.errors).toEqual([{ msg: "Notes must be a string", path: "notes" }])
        expect(tooLong.body.errors).toEqual([
            { msg: "Notes must be up to 255 characters", path: "notes" }
        ])
    })

    it("creates an inactive part number when isActive is false", async () => {
        const res = await createPart({ ...validPart, isActive: false })

        expect(res.body.data.isActive).toBe(false)
    })

    it("rejects an isActive that is not a boolean", async () => {
        const res = await createPart({ ...validPart, isActive: "false" })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { msg: "isActive must be true or false", path: "isActive" }
        ])
    })

    it("ignores fields it does not accept, like a stock quantity", async () => {
        const res = await createPart({ ...validPart, id: 500, quantity: 1200 })

        expect(res.body.data.id).toBe(1)
        expect(res.body.data).not.toHaveProperty("quantity")
    })
})

describe("GET /api/part-numbers", () => {
    it("returns an empty list with its meta", async () => {
        const res = await request(server).get("/api/part-numbers")

        expect(res.status).toBe(200)
        expect(res.body).toEqual({
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
    })

    it("returns the part numbers in code order, leaving out the inactive ones", async () => {
        await createPart({ code: "C-1", name: "Pieza C" })
        await createPart({ code: "A-1", name: "Pieza A" })
        await createPart({ code: "B-1", name: "Pieza B", isActive: false })

        const res = await request(server).get("/api/part-numbers")

        expect(codes(res)).toEqual(["A-1", "C-1"])
        expect(res.body.meta.total).toBe(2)
    })

    it("includes the inactive part numbers when includeInactive is true", async () => {
        await createPart({ code: "A-1", name: "Pieza A" })
        await createPart({ code: "B-1", name: "Pieza B", isActive: false })

        const res = await request(server).get("/api/part-numbers?includeInactive=true")

        expect(codes(res)).toEqual(["A-1", "B-1"])
    })

    it("paginates with page and limit", async () => {
        for (let i = 1; i <= 5; i++) {
            await createPart({ code: `P-${i}`, name: `Pieza ${i}` })
        }

        const res = await request(server).get("/api/part-numbers?page=2&limit=2")

        expect(codes(res)).toEqual(["P-3", "P-4"])
        expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 })
    })

    it("returns 400 for an invalid page or includeInactive", async () => {
        const page = await request(server).get("/api/part-numbers?page=0")
        const inactive = await request(server).get("/api/part-numbers?includeInactive=yes")

        expect(page.status).toBe(400)
        expect(page.body.errors[0].path).toBe("page")
        expect(inactive.status).toBe(400)
        expect(inactive.body.errors[0].path).toBe("includeInactive")
    })
})

describe("GET /api/part-numbers?search=", () => {
    async function search(query: string) {
        return request(server).get(`/api/part-numbers?${query}`)
    }

    beforeEach(async () => {
        await createPart({ code: "52011-LH", name: "Soporte izquierdo" })
        await createPart({ code: "52011-RH", name: "Soporte derecho" })
        await createPart({ code: "70300", name: "Placa base" })
        await createPart({ code: "52099-LH", name: "Soporte viejo", isActive: false })
    })

    it("finds part numbers by part of the code, ignoring case", async () => {
        const res = await search("search=-lh")

        expect(res.status).toBe(200)
        expect(codes(res)).toEqual(["52011-LH"])
    })

    it("finds part numbers by part of the name, ignoring case", async () => {
        const res = await search("search=SOPORTE")

        expect(codes(res)).toEqual(["52011-LH", "52011-RH"])
    })

    it("leaves out the inactive matches unless includeInactive is true", async () => {
        const res = await search("search=soporte&includeInactive=true")

        expect(codes(res)).toEqual(["52011-LH", "52011-RH", "52099-LH"])
    })

    it("trims the search and returns everything for an empty one", async () => {
        const trimmed = await search("search=%20%20placa%20%20")
        const empty = await search("search=%20%20")

        expect(codes(trimmed)).toEqual(["70300"])
        expect(empty.body.meta.total).toBe(3)
    })

    it("treats % and _ as plain characters, not wildcards", async () => {
        await createPart({ code: "P_50%", name: "Pieza" })

        const percent = await search("search=%25")
        const underscore = await search("search=_")

        expect(codes(percent)).toEqual(["P_50%"])
        expect(codes(underscore)).toEqual(["P_50%"])
    })

    it("returns 400 for a search longer than 50 characters", async () => {
        const res = await search(`search=${"a".repeat(51)}`)

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { msg: "Search must be up to 50 characters", path: "search" }
        ])
    })
})

describe("GET /api/part-numbers/:id", () => {
    it("returns the part number, even an inactive one", async () => {
        await createPart({ ...validPart, isActive: false })

        const res = await request(server).get("/api/part-numbers/1")

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ code: "52011-LH", isActive: false })
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server).get("/api/part-numbers/99")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ msg: "Part number not found" }])
    })

    it("returns 400 for an invalid id", async () => {
        const res = await request(server).get("/api/part-numbers/abc")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([{ msg: "Invalid ID", path: "id" }])
    })
})

describe("PUT /api/part-numbers/:id", () => {
    const update = {
        code: "52011-RH",
        name: "Soporte derecho",
        notes: "Cambió de nombre",
        isActive: true
    }

    it("updates the part number", async () => {
        await createPart(validPart)

        const res = await request(server).put("/api/part-numbers/1").send(update)

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject(update)
    })

    it("deactivates the part number", async () => {
        await createPart(validPart)

        const res = await request(server)
            .put("/api/part-numbers/1")
            .send({ ...validPart, isActive: false })

        expect(res.body.data.isActive).toBe(false)
    })

    it("clears the notes when they are not sent", async () => {
        await createPart({ ...validPart, notes: "Va en caja azul" })

        const res = await request(server)
            .put("/api/part-numbers/1")
            .send({ ...validPart, isActive: true })

        expect(res.body.data.notes).toBeNull()
    })

    it("returns 400 when isActive or the name is missing", async () => {
        await createPart(validPart)

        const res = await request(server).put("/api/part-numbers/1").send({ code: validPart.code })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { msg: "Name is required", path: "name" },
            { msg: "isActive is required", path: "isActive" }
        ])
    })

    it("returns 409 when the code belongs to another part number", async () => {
        await createPart(validPart)
        await createPart({ code: "52011-RH", name: "Soporte derecho" })

        const res = await request(server)
            .put("/api/part-numbers/2")
            .send({ ...validPart, code: "52011-lh", isActive: true })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([{ msg: "Code already exists", path: "code" }])
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server)
            .put("/api/part-numbers/99")
            .send({ ...validPart, isActive: true })

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ msg: "Part number not found" }])
    })
})

import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Die from "../models/Die.model"
import Press from "../models/Press.model"

beforeAll(async () => {
    await db.sync({ force: true })
    await signIn()
})

// Presses 1 to 6 have ids 1 to 6. Press 6 is inactive
beforeEach(async () => {
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })
    for (const number of [1, 2, 3, 4, 5, 6]) {
        await request(server)
            .post("/api/presses")
            .send({ number, isActive: number !== 6 })
    }
})

afterAll(async () => {
    await db.close()
})

const validDie = { name: "TRP-TI-P42-104-C2", kind: "C", piecesPerStroke: 2 }

async function createDie(body: object) {
    return request(server).post("/api/dies").send(body)
}

async function updateDie(id: number, body: object) {
    return request(server)
        .put(`/api/dies/${id}`)
        .send({ ...validDie, isActive: true, ...body })
}

const pressNumbers = (die: { presses: { number: number }[] }) =>
    die.presses.map((press) => press.number)

describe("presses of a die", () => {
    it("creates a die with its presses, in number order", async () => {
        const res = await createDie({ ...validDie, pressIds: [5, 4] })

        expect(res.status).toBe(201)
        expect(res.body.data.presses).toEqual([
            { id: 4, number: 4, isActive: true },
            { id: 5, number: 5, isActive: true }
        ])
    })

    it("creates a die without presses when pressIds is not sent", async () => {
        const res = await createDie(validDie)

        expect(res.status).toBe(201)
        expect(res.body.data.presses).toEqual([])
    })

    it("accepts an empty list of presses", async () => {
        const res = await createDie({ ...validDie, pressIds: [] })

        expect(res.status).toBe(201)
        expect(res.body.data.presses).toEqual([])
    })

    it("returns 400 when a press does not exist, and saves nothing", async () => {
        const res = await createDie({ ...validDie, pressIds: [4, 99] })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "press_does_not_exist", msg: "Press does not exist", path: "pressIds" }
        ])
        expect(await Die.count()).toBe(0)
    })

    it("returns 400 when a press is inactive", async () => {
        const res = await createDie({ ...validDie, pressIds: [4, 6] })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "press_inactive", msg: "Press is inactive", path: "pressIds" }
        ])
    })

    it("rejects pressIds that is not a list", async () => {
        for (const pressIds of [4, "4", null, { id: 4 }]) {
            const res = await createDie({ ...validDie, pressIds })

            expect(res.status).toBe(400)
            expect(res.body.errors).toEqual([
                {
                    code: "invalid_value",
                    msg: "pressIds must be a list of up to 99 press ids",
                    path: "pressIds"
                }
            ])
        }
    })

    it("rejects press ids that are not whole numbers", async () => {
        for (const pressIds of [[0], [4.5], ["4"], [null]]) {
            const res = await createDie({ ...validDie, pressIds })

            expect(res.status).toBe(400)
            expect(res.body.errors).toEqual([
                {
                    code: "invalid_value",
                    msg: "Each press id must be a whole number",
                    path: "pressIds"
                }
            ])
        }
    })

    it("rejects a press repeated in pressIds", async () => {
        const res = await createDie({ ...validDie, pressIds: [4, 4] })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "pressIds cannot repeat a press", path: "pressIds" }
        ])
    })

    it("lists each die with its presses, counting each die once", async () => {
        await createDie({ ...validDie, name: "A-C2", pressIds: [1, 2, 3] })
        await createDie({ ...validDie, name: "B-C2", pressIds: [3, 2] })
        await createDie({ ...validDie, name: "C-C2" })

        const res = await request(server).get("/api/dies?limit=2")

        expect(res.body.data.map(pressNumbers)).toEqual([
            [1, 2, 3],
            [2, 3]
        ])
        expect(res.body.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 })
    })

    it("keeps the presses and the count with a search", async () => {
        await createDie({ ...validDie, name: "A-C2", pressIds: [1, 2] })
        await createDie({ ...validDie, name: "B-C2", pressIds: [2] })

        const res = await request(server).get("/api/dies?search=a-")

        expect(res.body.data.map(pressNumbers)).toEqual([[1, 2]])
        expect(res.body.meta.total).toBe(1)
    })

    it("returns a die with its presses", async () => {
        await createDie({ ...validDie, pressIds: [2, 1] })

        const res = await request(server).get("/api/dies/1")

        expect(pressNumbers(res.body.data)).toEqual([1, 2])
    })

    it("replaces the presses of a die", async () => {
        await createDie({ ...validDie, pressIds: [1, 2] })

        const res = await updateDie(1, { pressIds: [2, 3] })

        expect(res.status).toBe(200)
        expect(pressNumbers(res.body.data)).toEqual([2, 3])
    })

    it("keeps the presses when pressIds is not sent", async () => {
        await createDie({ ...validDie, pressIds: [1, 2] })

        const res = await updateDie(1, { notes: "Revisado" })

        expect(res.status).toBe(200)
        expect(pressNumbers(res.body.data)).toEqual([1, 2])
    })

    it("removes every press with an empty list", async () => {
        await createDie({ ...validDie, pressIds: [1, 2] })

        const res = await updateDie(1, { pressIds: [] })

        expect(res.body.data.presses).toEqual([])
    })

    it("keeps a press the die already runs on after it was deactivated", async () => {
        await createDie({ ...validDie, pressIds: [1, 2] })
        await request(server).put("/api/presses/2").send({ number: 2, isActive: false })

        const res = await updateDie(1, { pressIds: [1, 2] })

        expect(res.status).toBe(200)
        expect(res.body.data.presses).toEqual([
            { id: 1, number: 1, isActive: true },
            { id: 2, number: 2, isActive: false }
        ])
    })

    it("returns 400 when an inactive press is added, and keeps the presses", async () => {
        await createDie({ ...validDie, pressIds: [1] })

        const res = await updateDie(1, { pressIds: [1, 6] })
        const die = await request(server).get("/api/dies/1")

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "press_inactive", msg: "Press is inactive", path: "pressIds" }
        ])
        expect(pressNumbers(die.body.data)).toEqual([1])
    })

    it("returns 400 when an added press does not exist", async () => {
        await createDie(validDie)

        const res = await updateDie(1, { pressIds: [99] })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "press_does_not_exist", msg: "Press does not exist", path: "pressIds" }
        ])
    })
})

describe("dies of a press", () => {
    it("counts the active dies of each press", async () => {
        await createDie({ ...validDie, name: "A-C2", pressIds: [1, 2] })
        await createDie({ ...validDie, name: "B-C2", pressIds: [1] })
        await createDie({ ...validDie, name: "C-C2", pressIds: [1], isActive: false })

        const res = await request(server).get("/api/presses")
        const counts = Object.fromEntries(
            res.body.data.map((press: { number: number; dieCount: number }) => [
                press.number,
                press.dieCount
            ])
        )

        expect(counts).toEqual({ 1: 2, 2: 1, 3: 0, 4: 0, 5: 0 })
    })

    it("returns a press with its dies by name, inactive ones too", async () => {
        await createDie({ ...validDie, name: "B-C2", pressIds: [1] })
        await createDie({ ...validDie, name: "A-C2", pressIds: [1], isActive: false })
        await createDie({ ...validDie, name: "C-C2", pressIds: [2] })

        const res = await request(server).get("/api/presses/1")

        expect(res.body.data.dies).toEqual([
            { id: 2, name: "A-C2", kind: "C", piecesPerStroke: 2, isActive: false },
            { id: 1, name: "B-C2", kind: "C", piecesPerStroke: 2, isActive: true }
        ])
    })

    it("returns a press without dies as an empty list", async () => {
        const res = await request(server).get("/api/presses/3")

        expect(res.body.data.dies).toEqual([])
    })

    it("returns the dies of a press after updating it", async () => {
        await createDie({ ...validDie, pressIds: [1] })

        const res = await request(server)
            .put("/api/presses/1")
            .send({ number: 1, notes: "Chica", isActive: true })

        expect(res.status).toBe(200)
        expect(res.body.data.dies.map((die: { name: string }) => die.name)).toEqual([
            "TRP-TI-P42-104-C2"
        ])
    })
})

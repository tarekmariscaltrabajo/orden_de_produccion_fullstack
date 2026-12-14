import request from "supertest"
import server from "../server"
import db from "../config/db"
import ChangeLog from "../models/ChangeLog.model"
import Role, { PERMISSIONS } from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { hashToken } from "../handlers/credentials"

// Each person with their session already open: the cookie is their username
async function enter(username: string, name: string, roleId: number) {
    const user = await User.create({
        username,
        name,
        roleId,
        secretHash: "none",
        mustChangeSecret: false
    })
    await Session.create({
        tokenHash: hashToken(username),
        userId: user.id,
        expiresAt: new Date("2100-01-01")
    })
}

const as = (who: string, path: string) => request(server).get(path).set("Cookie", `session=${who}`)
const list = async (query = "") => {
    const res = await as("ana", `/api/change-log${query}`)
    expect(res.status).toBe(200)
    return res.body
}
const labels = async (query: string) =>
    (await list(query)).data.map((change: { label: string }) => change.label)

// A change, by Ana and of an order unless it says otherwise
const add = (label: string, changes: object = {}) =>
    ChangeLog.create({
        userId: 1,
        entity: "order",
        entityId: 1,
        label,
        action: "created",
        changes: [],
        ...changes
    })

beforeEach(async () => {
    await db.sync({ force: true })
    const admin = await Role.create({ name: "Administrador", isAdmin: true })
    const leader = await Role.create({ name: "Líder", permissions: [...PERMISSIONS] })
    await enter("ana", "Ana Torres", admin.id)
    await enter("maria", "María López", leader.id)
})

afterAll(async () => {
    await db.close()
})

describe("the change log", () => {
    it("is only for administrators, even with every permission", async () => {
        expect((await request(server).get("/api/change-log")).status).toBe(401)
        expect((await as("maria", "/api/change-log")).status).toBe(403)
        expect((await as("ana", "/api/change-log")).status).toBe(200)
    })

    it("has no route that edits or deletes a change", async () => {
        await add("9917")
        for (const method of ["put", "patch", "delete"] as const) {
            const res = await request(server)
                [method]("/api/change-log/1")
                .set("Cookie", "session=ana")
                .send({ label: "x" })
            expect(res.status).toBe(404)
        }
        expect(await labels("")).toEqual(["9917"])
    })

    it("says who, what and each value, the newest first", async () => {
        await add("9917")
        await add("9917", {
            userId: 2,
            action: "hour_corrected",
            changes: [{ field: "pieces.left", from: 180, to: 200 }],
            detail: { hourId: 3, hour: 8 }
        })
        const { data, meta } = await list()
        expect(meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 })
        expect(data[0]).toEqual({
            id: 2,
            user: {
                id: 2,
                name: "María López",
                role: { id: 2, name: "Líder", isAdmin: false }
            },
            entity: "order",
            entityId: 1,
            label: "9917",
            action: "hour_corrected",
            changes: [{ field: "pieces.left", from: 180, to: 200 }],
            detail: { hourId: 3, hour: 8 },
            createdAt: expect.any(String)
        })
        expect(data[1].user.name).toBe("Ana Torres")
    })

    it("keeps what nobody signed in did, without a person", async () => {
        await add("ana", { userId: null, entity: "user" })
        expect((await list()).data[0].user).toBeNull()
    })

    it("searches what the record is called, and % and _ are plain text", async () => {
        await add("9917")
        await add("ESB3004I-AA", { entity: "finished_product" })
        await add("TRP_1", { entity: "die" })
        expect(await labels("?search=991")).toEqual(["9917"])
        expect(await labels("?search=%20esb3004%20")).toEqual(["ESB3004I-AA"])
        expect(await labels("?search=_")).toEqual(["TRP_1"])
        expect(await labels("?search=%25")).toEqual([])
        expect(await labels("?search=")).toHaveLength(3)
    })

    it("filters by person and by what was changed, together", async () => {
        await add("9917")
        await add("9918", { userId: 2 })
        await add("9172", { userId: 2, entity: "coil" })
        expect(await labels("?userId=2")).toEqual(["9172", "9918"])
        expect(await labels("?entity=order")).toEqual(["9918", "9917"])
        expect(await labels("?userId=2&entity=order")).toEqual(["9918"])
        expect(await labels("?userId=99")).toEqual([])
    })

    it("filters by the plant's day, both included", async () => {
        // 23:59 of the 10th, the whole 11th and 00:00 of the 12th, in the plant
        await add("10", { createdAt: new Date("2026-12-11T05:59:00Z") })
        await add("11 first", { createdAt: new Date("2026-12-11T06:00:00Z") })
        await add("11 last", { createdAt: new Date("2026-12-12T05:59:00Z") })
        await add("12", { createdAt: new Date("2026-12-12T06:00:00Z") })
        expect(await labels("?dateFrom=2026-12-11&dateTo=2026-12-11")).toEqual([
            "11 last",
            "11 first"
        ])
        expect(await labels("?dateFrom=2026-12-12")).toEqual(["12"])
        expect(await labels("?dateTo=2026-12-10")).toEqual(["10"])
    })

    it("comes in pages", async () => {
        for (const label of ["1", "2", "3"]) await add(label)
        expect(await labels("?limit=2")).toEqual(["3", "2"])
        expect(await labels("?limit=2&page=2")).toEqual(["1"])
        // Past the last page, the last one
        expect((await list("?limit=2&page=9")).meta.page).toBe(2)
    })

    it.each([
        ["entity=hour", "entity"],
        ["userId=0", "userId"],
        ["userId=x", "userId"],
        ["dateFrom=2026-02-30", "dateFrom"],
        ["dateFrom=2026-12-12&dateTo=2026-12-11", "dateTo"],
        [`search=${"x".repeat(101)}`, "search"],
        ["limit=101", "limit"],
        ["page=0", "page"]
    ])("turns down %s", async (query, path) => {
        const res = await as("ana", `/api/change-log?${query}`)
        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe(path)
    })
})

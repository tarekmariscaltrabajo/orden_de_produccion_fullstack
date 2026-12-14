import request from "supertest"
import server from "../server"
import db from "../config/db"
import ChangeLog from "../models/ChangeLog.model"
import Role from "../models/Role.model"
import User from "../models/User.model"
import { hashSecret } from "../domain/credentials"
import { rescueAdmin } from "../domain/users"

const PASSWORD = "troquel y prensa"
const roles: Record<string, Role> = {}
let passwordHash: string
let admin: string

const login = (username: string, secret: string) =>
    request(server).post("/api/auth/login").send({ username, secret })
const cookieOf = (res: request.Response) => res.headers["set-cookie"][0].split(";")[0]
const me = (cookie: string) => request(server).get("/api/auth/me").set("Cookie", cookie)
const choose = (cookie: string, secret: string) =>
    request(server).put("/api/auth/secret").set("Cookie", cookie).send({ secret })

beforeAll(async () => {
    await db.sync({ force: true })
    for (const name of ["Operador", "Líder", "Administrador"]) {
        roles[name] = await Role.create({ name, isAdmin: name === "Administrador" })
    }
    passwordHash = await hashSecret(PASSWORD)
})

// Ana, the administrator, is always user 1 and signed in
beforeEach(async () => {
    await User.truncate({ cascade: true, restartIdentity: true })
    await User.create({
        username: "ana",
        name: "Ana Torres",
        roleId: roles.Administrador.id,
        secretHash: passwordHash,
        mustChangeSecret: false
    })
    admin = cookieOf(await login("ana", PASSWORD))
})

afterAll(async () => {
    await db.close()
})

const call = (method: "get" | "post" | "put" | "patch", path: string, body?: object) =>
    request(server)[method](path).set("Cookie", admin).send(body)

const juan = (changes: object = {}) => ({
    username: "juan",
    name: "Juan Pérez",
    roleId: roles.Operador.id,
    ...changes
})
const create = (changes: object = {}) => call("post", "/api/users", juan(changes))
const edit = (id: number, changes: object = {}) =>
    call("put", `/api/users/${id}`, { ...juan(), isActive: true, ...changes })

describe("who can manage users", () => {
    it("asks to sign in, to have an own PIN and to be an administrator", async () => {
        expect((await request(server).get("/api/users")).status).toBe(401)

        const { body } = await create()
        const cookie = cookieOf(await login("juan", body.temporarySecret))
        const asJuan = (path: string) => request(server).get(path).set("Cookie", cookie)
        const early = await asJuan("/api/users")
        expect(early.status).toBe(403)
        expect(early.body.errors[0].msg).toBe("Choose your own PIN or password first")

        await choose(cookie, "2580")
        for (const path of ["/api/users", "/api/users/1", "/api/roles"]) {
            const res = await asJuan(path)
            expect(res.status).toBe(403)
            expect(res.body.errors[0].msg).toBe("Only an administrator can do this")
        }
    })
})

describe("POST /api/users", () => {
    it("creates a user with a temporary PIN that works", async () => {
        const res = await create({ username: " JUÁN ", name: "  Juan   Pérez " })

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 2,
            username: "juan",
            name: "Juan Pérez",
            role: { name: "Operador", isAdmin: false },
            isActive: true,
            mustChangeSecret: true,
            lastLoginAt: null
        })
        expect(res.body.temporarySecret).toMatch(/^\d{4}$/)
        expect(res.headers["cache-control"]).toBe("no-store")
        const entered = await login("juan", res.body.temporarySecret)
        expect(entered.body.data.mustChangeSecret).toBe(true)
    })

    it("gives an administrator a password", async () => {
        const res = await create({ roleId: roles.Administrador.id })
        expect(res.body.temporarySecret).toHaveLength(10)
    })

    it("never sends out the hash", async () => {
        await create()
        for (const path of ["/api/users", "/api/users/2", "/api/auth/me"]) {
            const { text } = await call("get", path)
            expect(text).not.toMatch(/hash|failedAttempts|lockedUntil/i)
        }
    })

    it("returns 400 with invalid data", async () => {
        for (const [changes, path] of [
            [{ username: "" }, "username"],
            [{ username: "j" }, "username"],
            [{ username: "juan perez" }, "username"],
            [{ username: "-juan" }, "username"],
            [{ username: "a".repeat(31) }, "username"],
            [{ name: " " }, "name"],
            [{ name: "a".repeat(81) }, "name"],
            [{ roleId: "1" }, "roleId"],
            [{ roleId: 99 }, "roleId"]
        ] as const) {
            const res = await create(changes)
            expect(res.status).toBe(400)
            expect(res.body.errors[0].path).toBe(path)
        }
    })

    it("returns 409 when the username is taken", async () => {
        await create()
        const res = await create({ username: "Juan", name: "Juan Díaz" })
        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "username_taken", msg: "Username already exists", path: "username" }
        ])
    })
})

describe("GET /api/users and /api/roles", () => {
    it("lists active users by name, and the inactive ones when asked", async () => {
        await create()
        await create({ username: "beto", name: "Beto Cruz" })
        await edit(2, { isActive: false })

        const names = async (query = "") =>
            (await call("get", `/api/users${query}`)).body.data.map((u: { name: string }) => u.name)
        expect(await names()).toEqual(["Ana Torres", "Beto Cruz"])
        expect(await names("?includeInactive=true")).toEqual([
            "Ana Torres",
            "Beto Cruz",
            "Juan Pérez"
        ])
        expect(await names("?search=BET")).toEqual(["Beto Cruz"])
        expect(await names("?sort=role&direction=desc")).toEqual(["Beto Cruz", "Ana Torres"])
    })

    it("sorts by every column", async () => {
        for (const sort of ["username", "name", "role", "lastLogin", "status"]) {
            expect((await call("get", `/api/users?sort=${sort}`)).status).toBe(200)
        }
        expect((await call("get", "/api/users?sort=secretHash")).status).toBe(400)
    })

    it("lists the roles with their active users", async () => {
        await create()
        const res = await call("get", "/api/roles")
        expect(
            res.body.data.map((role: { name: string; userCount: number }) => [
                role.name,
                role.userCount
            ])
        ).toEqual([
            ["Operador", 1],
            ["Líder", 0],
            ["Administrador", 1]
        ])
    })

    it("returns 404 when the user does not exist", async () => {
        expect((await call("get", "/api/users/99")).status).toBe(404)
        expect((await call("get", "/api/users/abc")).status).toBe(400)
    })
})

describe("PUT /api/users/:id", () => {
    it("edits a user and keeps their PIN and session", async () => {
        const { body } = await create()
        const cookie = cookieOf(await login("juan", body.temporarySecret))
        const res = await edit(2, { name: "Juan P. Ruiz", roleId: roles["Líder"].id })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ name: "Juan P. Ruiz", role: { name: "Líder" } })
        expect(res.body.temporarySecret).toBeNull()
        expect((await me(cookie)).body.data.role.name).toBe("Líder")
    })

    it("puts a deactivated user out right away", async () => {
        const { body } = await create()
        const cookie = cookieOf(await login("juan", body.temporarySecret))
        await edit(2, { isActive: false })
        expect((await me(cookie)).status).toBe(401)
        // Coming back does not bring back the old session
        await edit(2)
        expect((await me(cookie)).status).toBe(401)
    })

    it("gives a password to whoever becomes an administrator, and a PIN on the way back", async () => {
        await create()
        const up = await edit(2, { roleId: roles.Administrador.id })
        expect(up.body.temporarySecret).toHaveLength(10)
        expect(up.body.data.mustChangeSecret).toBe(true)
        const down = await edit(2)
        expect(down.body.temporarySecret).toMatch(/^\d{4}$/)
    })

    it("keeps at least one active administrator", async () => {
        const self = { username: "ana", name: "Ana Torres", roleId: roles.Administrador.id }
        for (const changes of [{ isActive: false }, { roleId: roles.Operador.id }]) {
            const res = await edit(1, { ...self, ...changes })
            expect(res.status).toBe(409)
            expect(res.body.errors[0].msg).toBe("At least one active administrator must stay")
        }
        // An inactive one does not count
        await create({ roleId: roles.Administrador.id })
        await edit(2, { roleId: roles.Administrador.id, isActive: false })
        expect((await edit(1, { ...self, isActive: false })).status).toBe(409)

        await edit(2, { roleId: roles.Administrador.id })
        expect((await edit(1, { ...self, isActive: false })).status).toBe(200)
    })

    it("does not let two administrators take each other out at once", async () => {
        const { body } = await create({ roleId: roles.Administrador.id })
        const other = cookieOf(await login("juan", body.temporarySecret))
        expect((await choose(other, "otra contraseña")).status).toBe(200)

        const results = await Promise.all([
            edit(2, { roleId: roles.Administrador.id, isActive: false }),
            request(server).put("/api/users/1").set("Cookie", other).send({
                username: "ana",
                name: "Ana Torres",
                roleId: roles.Administrador.id,
                isActive: false
            })
        ])
        expect(results.filter((res) => res.status === 200)).toHaveLength(1)
        const active = { isActive: true, roleId: roles.Administrador.id }
        expect(await User.count({ where: active })).toBe(1)
    })
})

describe("PATCH /api/users/:id/reset-secret", () => {
    it("gives a new PIN, ends the wait and closes the sessions", async () => {
        const { body } = await create()
        const cookie = cookieOf(await login("juan", body.temporarySecret))
        await User.update({ lockedUntil: new Date(Date.now() + 60_000) }, { where: { id: 2 } })

        const res = await call("patch", "/api/users/2/reset-secret")
        expect(res.status).toBe(200)
        expect((await me(cookie)).status).toBe(401)
        expect((await login("juan", res.body.temporarySecret)).status).toBe(200)
    })

    it("returns 409 for an inactive user", async () => {
        await create()
        await edit(2, { isActive: false })
        expect((await call("patch", "/api/users/2/reset-secret")).status).toBe(409)
    })
})

describe("the users' changes", () => {
    it("writes down who did each one, never the PIN", async () => {
        await create()
        await edit(2, { roleId: roles["Líder"].id })
        await edit(2, { roleId: roles["Líder"].id })
        await call("patch", "/api/users/2/reset-secret")

        const log = await ChangeLog.findAll({ order: [["id", "ASC"]] })
        expect(log.map(({ userId, action, label }) => [userId, action, label])).toEqual([
            [1, "created", "juan"],
            [1, "edited", "juan"],
            [1, "secret_reset", "juan"]
        ])
        expect(log[0].changes.map(({ field }) => field)).toEqual([
            "username",
            "name",
            "role",
            "isActive"
        ])
        expect(log[1].changes).toEqual([{ field: "role", from: "Operador", to: "Líder" }])
        expect(log[2].changes).toEqual([])
    })
})

describe("the command for the first administrator", () => {
    it("creates one, and gives a new password to one who exists", async () => {
        const first = await rescueAdmin("luisa", "Luisa Mora")
        expect(first.created).toBe(true)
        expect((await login("luisa", first.secret)).status).toBe(200)

        const again = await rescueAdmin("luisa")
        expect(again.created).toBe(false)
        expect((await login("luisa", first.secret)).status).toBe(401)
        expect((await login("luisa", again.secret)).status).toBe(200)
    })

    it("writes down what it did, without a person", async () => {
        const log = async () =>
            (
                await ChangeLog.findAll({
                    where: { entity: "user", label: "luisa" },
                    order: [["id", "ASC"]]
                })
            ).map(({ userId, action, changes }) => ({ userId, action, changes }))

        await rescueAdmin("luisa", "Luisa Mora")
        const created = await log()
        expect(created).toEqual([{ userId: null, action: "created", changes: expect.any(Array) }])
        expect(created[0].changes).toContainEqual({
            field: "role",
            from: null,
            to: "Administrador"
        })

        await rescueAdmin("luisa")
        expect((await log()).slice(1)).toEqual([
            { userId: null, action: "secret_reset", changes: [] }
        ])

        // One who was inactive is active again
        await User.update({ isActive: false }, { where: { username: "luisa" } })
        await rescueAdmin("luisa")
        expect((await log()).slice(2)).toEqual([
            {
                userId: null,
                action: "edited",
                changes: [{ field: "isActive", from: false, to: true }]
            },
            { userId: null, action: "secret_reset", changes: [] }
        ])
    })

    it("leaves alone who is not an administrator, and asks for a name", async () => {
        await create()
        const before = await ChangeLog.count()
        await expect(rescueAdmin("juan", "Juan Pérez")).rejects.toThrow("not an administrator")
        await expect(rescueAdmin("nadie")).rejects.toThrow("needs a name")
        expect(await ChangeLog.count()).toBe(before)
    })
})

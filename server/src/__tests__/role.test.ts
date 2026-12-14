import request from "supertest"
import server from "../server"
import db from "../config/db"
import swaggerSpec from "../config/swagger"
import ChangeLog from "../models/ChangeLog.model"
import Role, { Permission, PERMISSIONS } from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { hashToken } from "../domain/credentials"

let operador: Role
let administrador: Role

// Each person with their session already open: the cookie is their username
async function enter(username: string, roleId: number, changes: object = {}) {
    const user = await User.create({
        username,
        name: username,
        roleId,
        secretHash: "none",
        mustChangeSecret: false,
        ...changes
    })
    await Session.create({
        tokenHash: hashToken(username),
        userId: user.id,
        expiresAt: new Date("2100-01-01")
    })
    return user
}

type Method = "get" | "post" | "put" | "patch" | "delete"
const as = (who: string, method: Method, path: string, body?: object) =>
    request(server)[method](path).set("Cookie", `session=${who}`).send(body)

const roleData = (changes: object = {}) => ({
    name: "Calidad",
    permissions: ["deactivate", "capture_hours"],
    ...changes
})
const edit = (id: number, changes: object = {}) =>
    as("ana", "put", `/api/roles/${id}`, { ...roleData(), isActive: true, ...changes })

beforeEach(async () => {
    await db.sync({ force: true })
    operador = await Role.create({ name: "Operador", permissions: ["capture_hours"] })
    administrador = await Role.create({ name: "Administrador", isAdmin: true })
    await enter("ana", administrador.id)
    await enter("juan", operador.id)
})

afterAll(async () => {
    await db.close()
})

// What each route that changes something asks for. null is a route that saves nothing
const needed: Record<string, Permission | null> = {
    "post /api/materials": "manage_catalogs",
    "put /api/materials/{id}": "manage_catalogs",
    "post /api/suppliers": "manage_catalogs",
    "put /api/suppliers/{id}": "manage_catalogs",
    "post /api/part-numbers": "manage_catalogs",
    "put /api/part-numbers/{id}": "manage_catalogs",
    "post /api/dies": "manage_catalogs",
    "put /api/dies/{id}": "manage_catalogs",
    "post /api/presses": "manage_catalogs",
    "put /api/presses/{id}": "manage_catalogs",
    "post /api/coils": "manage_coils",
    "put /api/coils/{id}": "manage_coils",
    "patch /api/coils/{id}/deactivate": "deactivate",
    "patch /api/coils/{id}/reactivate": "deactivate",
    "post /api/orders/preview": null,
    "post /api/orders": "manage_orders",
    "patch /api/orders/{id}/close": "manage_orders",
    "patch /api/orders/{id}/deactivate": "deactivate",
    "post /api/orders/{id}/hours": "capture_hours",
    "put /api/orders/{id}/hours/{hourId}": "capture_hours",
    "delete /api/orders/{id}/hours/{hourId}": "capture_hours",
    "post /api/finished-products/{id}/exits": "record_exits",
    "post /api/finished-products/{id}/adjustments": "adjust_stock"
}

// Every documented route that changes something, but the ones of the session and the ones only
// an administrator has
function writeRoutes() {
    const { paths } = swaggerSpec as { paths: Record<string, Record<string, unknown>> }
    return Object.entries(paths)
        .filter(([path]) => !/^\/api\/(auth|users|roles)/.test(path))
        .flatMap(([path, methods]) =>
            Object.keys(methods)
                .filter((key) => ["post", "put", "patch", "delete"].includes(key))
                .map((method) => `${method} ${path}`)
        )
}

describe("what each role can do", () => {
    it("says for every route that changes something what it asks for", () => {
        expect(writeRoutes().sort()).toEqual(Object.keys(needed).sort())
    })

    it("turns down whoever has every permission but the one it asks for", async () => {
        for (const [route, permission] of Object.entries(needed)) {
            const [method, path] = route.split(" ") as [Method, string]
            const url = path.replace(/\{\w+\}/g, "1")
            await operador.update({
                permissions: PERMISSIONS.filter((each) => each !== permission)
            })
            const without = await as("juan", method, url, {})
            if (permission) {
                expect([route, without.status, without.body.errors[0].msg]).toEqual([
                    route,
                    403,
                    "Your role cannot do this"
                ])
            } else {
                expect([route, without.status]).toEqual([route, 400])
            }

            // With it, the request goes on and fails for what it sent
            if (!permission) continue
            await operador.update({ permissions: [permission] })
            const only = await as("juan", method, url, {})
            expect([route, [400, 404].includes(only.status)]).toEqual([route, true])
        }
    })

    it("lets everybody look things up, and the administrator do everything", async () => {
        await operador.update({ permissions: [] })
        for (const path of ["/api/home", "/api/orders", "/api/coils", "/api/materials"]) {
            expect((await as("juan", "get", path)).status).toBe(200)
        }
        expect((await as("juan", "post", "/api/materials", { code: "AC-1" })).status).toBe(403)
        expect((await as("ana", "post", "/api/materials", { code: "AC-1" })).status).toBe(201)
    })

    it("tells who is in what they can do, and a change counts right away", async () => {
        const can = async (who: string) =>
            (await as(who, "get", "/api/auth/me")).body.data.role.permissions
        expect(await can("juan")).toEqual(["capture_hours"])
        expect(await can("ana")).toEqual(PERMISSIONS)

        await edit(operador.id, { name: "Operador", permissions: ["manage_catalogs"] })
        expect(await can("juan")).toEqual(["manage_catalogs"])
        expect((await as("juan", "post", "/api/materials", { code: "AC-1" })).status).toBe(201)
    })
})

describe("managing roles", () => {
    it("is only for administrators, whatever their permissions are", async () => {
        await operador.update({ permissions: [...PERMISSIONS] })
        for (const [method, path] of [
            ["get", "/api/roles"],
            ["get", "/api/roles/1"],
            ["post", "/api/roles"],
            ["put", "/api/roles/1"]
        ] as [Method, string][]) {
            const res = await as("juan", method, path, roleData({ isActive: true }))
            expect(res.status).toBe(403)
        }
        expect((await request(server).get("/api/roles")).status).toBe(401)
    })

    it("creates one with its permissions in order, each once", async () => {
        const res = await as(
            "ana",
            "post",
            "/api/roles",
            roleData({
                name: "  Jefe   de calidad ",
                permissions: ["deactivate", "capture_hours", "deactivate"]
            })
        )
        expect(res.status).toBe(201)
        expect(res.body.data).toEqual({
            id: 3,
            name: "Jefe de calidad",
            isAdmin: false,
            permissions: ["capture_hours", "deactivate"],
            isActive: true,
            userCount: 0
        })
        expect((await as("ana", "get", "/api/roles/3")).body.data).toEqual(res.body.data)
    })

    it("cannot create another administrator's role", async () => {
        const res = await as("ana", "post", "/api/roles", roleData({ isAdmin: true }))
        expect(res.body.data.isAdmin).toBe(false)
        expect((await Role.findByPk(3))!.isAdmin).toBe(false)
    })

    it("accepts a role that only looks things up", async () => {
        const res = await as("ana", "post", "/api/roles", roleData({ permissions: [] }))
        expect(res.status).toBe(201)
        expect(res.body.data.permissions).toEqual([])
    })

    it("returns 400 for a name or permissions that are not valid", async () => {
        for (const [changes, path] of [
            [{ name: " " }, "name"],
            [{ name: "x".repeat(51) }, "name"],
            [{ name: 5 }, "name"],
            [{ permissions: undefined }, "permissions"],
            [{ permissions: "capture_hours" }, "permissions"],
            [{ permissions: ["manage_users"] }, "permissions"]
        ]) {
            const res = await as("ana", "post", "/api/roles", roleData(changes as object))
            expect(res.status).toBe(400)
            expect(res.body.errors[0].path).toBe(path)
        }
        expect((await edit(operador.id, { isActive: "true" })).body.errors[0].path).toBe("isActive")
    })

    it("returns 409 for a name another role has, without minding capitals or accents", async () => {
        await Role.create({ name: "Líder" })
        for (const name of ["Líder", "LIDER", "operador"]) {
            const res = await as("ana", "post", "/api/roles", roleData({ name }))
            expect(res.status).toBe(409)
            expect(res.body.errors).toEqual([
                { code: "name_taken", msg: "Name already exists", path: "name" }
            ])
        }
        expect((await edit(operador.id, { name: "Lider" })).status).toBe(409)
        expect((await edit(operador.id, { name: "OPERADOR" })).body.data.name).toBe("OPERADOR")
    })

    it("returns 404 for a role that does not exist", async () => {
        expect((await as("ana", "get", "/api/roles/99")).status).toBe(404)
        expect((await edit(99)).status).toBe(404)
    })

    it("does not change the administrator's role", async () => {
        const res = await edit(administrador.id, { name: "Jefe", permissions: [] })
        expect(res.status).toBe(409)
        expect((await administrador.reload()).name).toBe("Administrador")
    })
})

describe("deactivating a role", () => {
    it("waits until no active user has it", async () => {
        const res = await edit(operador.id, { name: "Operador", isActive: false })
        expect(res.status).toBe(409)
        expect(res.body.errors[0].path).toBe("isActive")

        await User.update({ isActive: false }, { where: { username: "juan" } })
        expect((await edit(operador.id, { name: "Operador", isActive: false })).status).toBe(200)

        const names = async (query: string) =>
            (await as("ana", "get", `/api/roles${query}`)).body.data.map(
                (role: { name: string }) => role.name
            )
        expect(await names("")).toEqual(["Administrador"])
        expect(await names("?includeInactive=true")).toEqual(["Operador", "Administrador"])
        expect((await as("ana", "get", "/api/roles?includeInactive=1")).status).toBe(400)
    })

    it("keeps it from being given to anybody", async () => {
        const unused = await Role.create({ name: "Calidad", isActive: false })
        const create = await as("ana", "post", "/api/users", {
            username: "luis",
            name: "Luis Mora",
            roleId: unused.id
        })
        expect(create.status).toBe(400)
        expect(create.body.errors).toEqual([
            { code: "role_inactive", msg: "Role is inactive", path: "roleId" }
        ])

        const juan = { username: "juan", name: "Juan Pérez", isActive: true, roleId: unused.id }
        expect((await as("ana", "put", "/api/users/2", juan)).status).toBe(400)
    })

    it("lets somebody inactive keep it, but not come back with it", async () => {
        await User.update({ isActive: false }, { where: { username: "juan" } })
        await operador.update({ isActive: false })

        const juan = { username: "juan", name: "Juan P. Ruiz", roleId: operador.id }
        const rename = await as("ana", "put", "/api/users/2", { ...juan, isActive: false })
        expect(rename.status).toBe(200)
        expect((await as("ana", "put", "/api/users/2", { ...juan, isActive: true })).status).toBe(
            400
        )
    })

    it("never leaves somebody active with an inactive role, even at the same time", async () => {
        const role = await Role.create({ name: "Calidad" })
        const [user, change] = await Promise.all([
            as("ana", "post", "/api/users", {
                username: "luis",
                name: "Luis Mora",
                roleId: role.id
            }),
            edit(role.id, { isActive: false })
        ])
        expect([user.status, change.status].filter((status) => status < 300)).toHaveLength(1)
    })
})

describe("the log of a role", () => {
    it("says which permissions were given and taken away, and nothing without changes", async () => {
        await as("ana", "post", "/api/roles", roleData())
        await edit(3, { permissions: ["deactivate", "adjust_stock"] })
        await edit(3, { permissions: ["adjust_stock", "deactivate"] })

        const log = await ChangeLog.findAll({ where: { entity: "role" }, order: [["id", "ASC"]] })
        expect(log.map(({ userId, label, action }) => [userId, label, action])).toEqual([
            [1, "Calidad", "created"],
            [1, "Calidad", "edited"]
        ])
        expect(log[1].changes).toEqual([
            { field: "permissions.capture_hours", from: true, to: false },
            { field: "permissions.adjust_stock", from: false, to: true }
        ])
    })
})

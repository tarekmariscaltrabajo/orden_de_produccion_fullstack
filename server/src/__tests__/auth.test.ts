import request from "supertest"
import server from "../server"
import db from "../config/db"
import Role from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { MAX_ATTEMPTS } from "../domain/signIn"
import { hashSecret, isEasyPin, temporarySecret } from "../domain/credentials"

let operador: Role
let administrador: Role

beforeAll(async () => {
    await db.sync({ force: true })
    operador = await Role.create({ name: "Operador" })
    administrador = await Role.create({ name: "Administrador", isAdmin: true })
})

beforeEach(async () => {
    await User.truncate({ cascade: true, restartIdentity: true })
})

afterAll(async () => {
    await db.close()
})

const createUser = async (changes: object = {}, secret = "2580") =>
    User.create({
        username: "maria",
        name: "María López",
        roleId: operador.id,
        secretHash: await hashSecret(secret),
        mustChangeSecret: false,
        ...changes
    })

const login = (username: unknown, secret: unknown) =>
    request(server).post("/api/auth/login").send({ username, secret })

const cookieOf = (res: request.Response) => res.headers["set-cookie"]?.[0].split(";")[0] ?? ""
const me = (cookie: string) => request(server).get("/api/auth/me").set("Cookie", cookie)

describe("POST /api/auth/login", () => {
    it("lets a user in with their PIN and says who they are", async () => {
        await createUser()
        const res = await login("maria", "2580")

        expect(res.status).toBe(200)
        expect(res.body.data).toEqual({
            id: 1,
            username: "maria",
            name: "María López",
            role: { id: operador.id, name: "Operador", isAdmin: false, permissions: [] },
            mustChangeSecret: false
        })
        const entered = await me(cookieOf(res))
        expect(entered.status).toBe(200)
        expect(entered.body.data.name).toBe("María López")
    })

    it("takes the username with capitals, accents and spaces around", async () => {
        await createUser()
        for (const username of ["MARIA", " María "]) {
            expect((await login(username, "2580")).status).toBe(200)
        }
    })

    it("keeps the cookie away from scripts and other sites", async () => {
        await createUser()
        const cookie = (await login("maria", "2580")).headers["set-cookie"][0]
        expect(cookie).toContain("HttpOnly")
        expect(cookie).toContain("SameSite=Strict")
    })

    it("stores only the hash of the session's token", async () => {
        await createUser()
        const token = cookieOf(await login("maria", "2580")).split("=")[1]
        const [session] = await Session.findAll()
        expect(session.tokenHash).not.toBe(token)
        expect((await me(`session=${session.tokenHash}`)).status).toBe(401)
    })

    it("answers the same for a wrong PIN, an unknown user and an inactive one", async () => {
        await createUser()
        await createUser({ username: "rosa", isActive: false })
        for (const [username, secret] of [
            ["maria", "9999"],
            ["nadie", "2580"],
            ["rosa", "2580"]
        ]) {
            const res = await login(username, secret)
            expect(res.status).toBe(401)
            expect(res.body.errors).toEqual([
                { code: "wrong_credentials", msg: "Wrong user or PIN" }
            ])
            expect(res.headers["set-cookie"]).toBeUndefined()
        }
    })

    it("returns 400 without a username or a PIN", async () => {
        expect((await login("", "2580")).body.errors[0].path).toBe("username")
        expect((await login("maria", undefined)).body.errors[0].path).toBe("secret")
        expect((await login("maria", 2580)).status).toBe(400)
    })

    it("makes the user wait after too many wrong tries, even with the right PIN", async () => {
        const user = await createUser()
        for (let i = 0; i < MAX_ATTEMPTS; i++) {
            expect((await login("maria", "9999")).status).toBe(401)
        }
        const res = await login("maria", "2580")
        expect(res.status).toBe(429)
        expect(res.body.waitSeconds).toBeGreaterThan(4 * 60)
        expect(res.body.waitSeconds).toBeLessThanOrEqual(5 * 60)

        await user.reload()
        expect(user.lockedUntil!.getTime()).toBeGreaterThan(Date.now() + 4 * 60 * 1000)
        // Rounded up: at the end of the count, the wait is over
        await user.update({ lockedUntil: new Date(Date.now() + 90_500) })
        expect((await login("maria", "2580")).body.waitSeconds).toBe(91)

        await user.update({ lockedUntil: new Date(Date.now() - 1000) })
        expect((await login("maria", "2580")).status).toBe(200)
    })

    it("counts tries made at the same time", async () => {
        await createUser()
        const results = await Promise.all(
            Array.from({ length: MAX_ATTEMPTS + 3 }, () => login("maria", "9999"))
        )
        const count = (status: number) => results.filter((res) => res.status === status).length
        expect(count(401)).toBe(MAX_ATTEMPTS)
        expect(count(429)).toBe(3)
    })

    it("starts the count over after the right PIN", async () => {
        const user = await createUser()
        await login("maria", "9999")
        await login("maria", "2580")
        await user.reload()
        expect(user.failedAttempts).toBe(0)
        expect(user.lastLoginAt).not.toBeNull()
    })

    it("closes the session of whoever was in that browser", async () => {
        await createUser()
        await createUser({ username: "juan", name: "Juan Pérez" })
        const first = cookieOf(await login("maria", "2580"))
        const second = cookieOf(
            await request(server)
                .post("/api/auth/login")
                .set("Cookie", first)
                .send({ username: "juan", secret: "2580" })
        )
        expect((await me(first)).status).toBe(401)
        expect((await me(second)).body.data.username).toBe("juan")
    })
})

describe("GET /api/auth/me and POST /api/auth/logout", () => {
    it("returns 401 without a session, or with a made up one", async () => {
        expect((await request(server).get("/api/auth/me")).status).toBe(401)
        expect((await me("session=abc")).status).toBe(401)
    })

    it("returns 401 once the session expires", async () => {
        await createUser()
        const cookie = cookieOf(await login("maria", "2580"))
        await Session.update({ expiresAt: new Date(Date.now() - 1000) }, { where: {} })
        expect((await me(cookie)).status).toBe(401)
    })

    it("returns 401 once the user is deactivated", async () => {
        const user = await createUser()
        const cookie = cookieOf(await login("maria", "2580"))
        await user.update({ isActive: false })
        expect((await me(cookie)).status).toBe(401)
    })

    it("signs out", async () => {
        await createUser()
        const cookie = cookieOf(await login("maria", "2580"))
        const res = await request(server).post("/api/auth/logout").set("Cookie", cookie)
        expect(res.status).toBe(204)
        expect((await me(cookie)).status).toBe(401)
        expect(await Session.count()).toBe(0)
        expect((await request(server).post("/api/auth/logout")).status).toBe(204)
    })
})

describe("PUT /api/auth/secret", () => {
    const choose = (cookie: string, secret: unknown) =>
        request(server).put("/api/auth/secret").set("Cookie", cookie).send({ secret })

    it("replaces the temporary PIN with the person's own", async () => {
        await createUser({ mustChangeSecret: true }, "4827")
        const entered = await login("maria", "4827")
        expect(entered.body.data.mustChangeSecret).toBe(true)

        const res = await choose(cookieOf(entered), "2580")
        expect(res.status).toBe(200)
        expect(res.body.data.mustChangeSecret).toBe(false)
        expect((await me(cookieOf(entered))).status).toBe(200)
        expect((await login("maria", "4827")).status).toBe(401)
        expect((await login("maria", "2580")).status).toBe(200)
    })

    it("closes the other sessions opened with the temporary one", async () => {
        await createUser({ mustChangeSecret: true }, "4827")
        const other = cookieOf(await login("maria", "4827"))
        await choose(cookieOf(await login("maria", "4827")), "2580")
        expect((await me(other)).status).toBe(401)
    })

    it("turns down PINs that are not 4 digits, easy ones and the temporary one", async () => {
        await createUser({ mustChangeSecret: true }, "4827")
        const cookie = cookieOf(await login("maria", "4827"))
        for (const pin of ["123", "12345", "12a4", "0000", "1234", "4321", "4827", 2580]) {
            const res = await choose(cookie, pin)
            expect(res.status).toBe(400)
            expect(res.body.errors[0].path).toBe("secret")
        }
    })

    it("asks an administrator for a password of 8 characters", async () => {
        await createUser({ roleId: administrador.id, mustChangeSecret: true }, "temporal22")
        const cookie = cookieOf(await login("maria", "temporal22"))
        expect((await choose(cookie, "2580")).status).toBe(400)
        expect((await choose(cookie, "troquel y prensa")).status).toBe(200)
        expect((await login("maria", "troquel y prensa")).status).toBe(200)
    })

    it("is only for whoever has a temporary one", async () => {
        await createUser()
        const cookie = cookieOf(await login("maria", "2580"))
        expect((await choose(cookie, "7391")).status).toBe(409)
        const anonymous = await request(server).put("/api/auth/secret").send({ secret: "7391" })
        expect(anonymous.status).toBe(401)
    })
})

describe("the rest of the API", () => {
    const paths = [
        "materials",
        "suppliers",
        "coils",
        "part-numbers",
        "dies",
        "presses",
        "orders",
        "finished-products",
        "home",
        "traceability/search?search=1",
        "unknown"
    ]

    it("asks to sign in", async () => {
        for (const path of paths) {
            const res = await request(server).get(`/api/${path}`)
            expect([path, res.status]).toEqual([path, 401])
            expect(res.body.errors).toEqual([{ code: "not_signed_in", msg: "Sign in to continue" }])
        }
        expect((await request(server).post("/api/materials").send({ code: "A" })).status).toBe(401)
    })

    it("waits for a PIN of their own", async () => {
        await createUser({ mustChangeSecret: true }, "4827")
        const cookie = cookieOf(await login("maria", "4827"))
        const get = () => request(server).get("/api/materials").set("Cookie", cookie)
        expect((await get()).status).toBe(403)
        await request(server).put("/api/auth/secret").set("Cookie", cookie).send({ secret: "2580" })
        expect((await get()).status).toBe(200)
    })
})

describe("temporary secrets", () => {
    it("gives 4 digits that are not easy, and a password to administrators", () => {
        for (let i = 0; i < 500; i++) {
            const pin = temporarySecret(false)
            expect(pin).toMatch(/^\d{4}$/)
            expect(isEasyPin(pin)).toBe(false)
        }
        expect(temporarySecret(true)).toMatch(/^[a-z2-9]{10}$/)
    })

    it("knows which PINs are easy", () => {
        for (const pin of ["0000", "7777", "0123", "6789", "9876"]) {
            expect(isEasyPin(pin)).toBe(true)
        }
        for (const pin of ["2580", "1357", "1122", "1235"]) {
            expect(isEasyPin(pin)).toBe(false)
        }
    })
})

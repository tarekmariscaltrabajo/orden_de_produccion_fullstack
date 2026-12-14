import request, { signIn } from "./fixtures/signedIn"
import db from "../config/db"
import server, { connectDB } from "../server"
import Material from "../models/Material.model"

beforeAll(async () => {
    await db.sync({ force: true })
    await signIn()
})

afterAll(async () => {
    await db.close()
})

describe("server", () => {
    it("returns 404 in JSON for an unknown route", async () => {
        const res = await request(server).get("/api/rollos")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "route_not_found", msg: "Route not found" }])
    })

    it("returns 400 in JSON for a malformed body", async () => {
        const res = await request(server)
            .post("/api/rollos")
            .set("Content-Type", "application/json")
            .send('{"folio":')

        expect(res.status).toBe(400)
        expect(res.headers["content-type"]).toMatch(/json/)
    })

    it("returns 500 without details when the database fails", async () => {
        jest.spyOn(Material, "findAndCountAll").mockRejectedValueOnce(new Error("DB down"))
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {})

        const res = await request(server).get("/api/materials")

        expect(res.status).toBe(500)
        expect(res.body.errors).toEqual([{ code: "internal_error", msg: "Internal server error" }])
        expect(consoleError).toHaveBeenCalled()
        consoleError.mockRestore()
    })
})

describe("connectDB", () => {
    it("throws when the database is not reachable", async () => {
        jest.spyOn(db, "authenticate").mockRejectedValueOnce(new Error("DB down"))

        await expect(connectDB()).rejects.toThrow("DB down")
    })
})

describe("CORS", () => {
    it("allows requests from the frontend", async () => {
        const res = await request(server).get("/api/rollos").set("Origin", "http://localhost:5721")

        expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5721")
    })

    it("does not allow requests from other origins", async () => {
        const res = await request(server).get("/api/rollos").set("Origin", "http://other-site.test")

        expect(res.headers["access-control-allow-origin"]).not.toBe("http://other-site.test")
    })

    it("answers the preflight of a POST", async () => {
        const res = await request(server)
            .options("/api/rollos")
            .set("Origin", "http://localhost:5721")
            .set("Access-Control-Request-Method", "POST")
            .set("Access-Control-Request-Headers", "content-type")

        expect(res.status).toBe(204)
        expect(res.headers["access-control-allow-methods"]).toContain("POST")
    })
})

describe("client", () => {
    it("serves the files of the client", async () => {
        const res = await request(server).get("/favicon.svg")

        expect(res.status).toBe(200)
        expect(res.headers["content-type"]).toMatch(/svg/)
    })

    it("serves index.html for the routes of the client", async () => {
        const res = await request(server).get("/aceros?estado=disponible")

        expect(res.status).toBe(200)
        expect(res.text).toContain("Cliente de prueba")
    })
})

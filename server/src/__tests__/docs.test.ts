import request from "supertest"
import server from "../server"
import db from "../config/db"
import SwaggerParser from "@apidevtools/swagger-parser"
import swaggerSpec from "../config/swagger"
import { ERRORS } from "../domain/errors"

afterAll(async () => {
    await db.close()
})

describe("API docs", () => {
    it("is a valid OpenAPI document", async () => {
        const docs = await SwaggerParser.validate(JSON.parse(JSON.stringify(swaggerSpec)))

        expect(docs.info.title).toBe("Orden de Produccion API")
    })

    it("documents the code of every error, and no other", async () => {
        const docs = await SwaggerParser.validate(JSON.parse(JSON.stringify(swaggerSpec)))
        const { schemas } = (docs as { components: { schemas: Record<string, any> } }).components

        expect(schemas.Error.properties.code.enum).toEqual(Object.keys(ERRORS))
    })

    it("documents every route", async () => {
        const docs = await SwaggerParser.validate(JSON.parse(JSON.stringify(swaggerSpec)))

        expect(Object.keys(docs.paths ?? {}).sort()).toEqual([
            "/api/auth/login",
            "/api/auth/logout",
            "/api/auth/me",
            "/api/auth/secret",
            "/api/change-log",
            "/api/coils",
            "/api/coils/{id}",
            "/api/coils/{id}/deactivate",
            "/api/coils/{id}/reactivate",
            "/api/dies",
            "/api/dies/{id}",
            "/api/display/presses/{number}",
            "/api/display/presses/{number}/events",
            "/api/finished-products",
            "/api/finished-products/{id}",
            "/api/finished-products/{id}/adjustments",
            "/api/finished-products/{id}/exits",
            "/api/home",
            "/api/materials",
            "/api/materials/{id}",
            "/api/orders",
            "/api/orders/coil/{folio}",
            "/api/orders/coils",
            "/api/orders/number/{number}",
            "/api/orders/preview",
            "/api/orders/{id}",
            "/api/orders/{id}/close",
            "/api/orders/{id}/deactivate",
            "/api/orders/{id}/hours",
            "/api/orders/{id}/hours/{hourId}",
            "/api/part-numbers",
            "/api/part-numbers/{id}",
            "/api/presses",
            "/api/presses/{id}",
            "/api/roles",
            "/api/roles/{id}",
            "/api/suppliers",
            "/api/suppliers/last",
            "/api/suppliers/{id}",
            "/api/traceability/coils/{id}",
            "/api/traceability/invoices",
            "/api/traceability/orders/{id}",
            "/api/traceability/part-numbers/{id}",
            "/api/traceability/search",
            "/api/traceability/suggest",
            "/api/users",
            "/api/users/{id}",
            "/api/users/{id}/reset-secret"
        ])
    })

    it("serves the docs page at /docs", async () => {
        const res = await request(server).get("/docs/")

        expect(res.status).toBe(200)
        expect(res.text).toContain("Swagger UI")
    })
})

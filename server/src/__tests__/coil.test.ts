import type { Response } from "supertest"
import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import SteelCoil from "../models/SteelCoil.model"

beforeAll(async () => {
    await db.sync({ force: true })
    await signIn()
})

let materialId: number

beforeEach(async () => {
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    materialId = (await Material.create({ code: "AC-CMAL3004LR" })).id
})

afterAll(async () => {
    await db.close()
})

// The measures of the label of coil 9054
const label = {
    folio: 9054,
    invoice: "F-12345",
    coilNumber: "R-7788",
    weightKg: 1000,
    widthMm: 475,
    thicknessMm: 1.75,
    feedMm: 260
}

function validCoil(changes: object = {}) {
    return { ...label, materialId, ...changes }
}

async function createCoil(body: object) {
    return request(server).post("/api/coils").send(body)
}

function withoutFeed(body: Record<string, unknown>) {
    const { feedMm, ...rest } = body
    return rest
}

const folios = (res: Response) => res.body.data.map((c: { folio: number }) => c.folio)

describe("POST /api/coils", () => {
    it("registers a coil, computes its gross weight and returns 201", async () => {
        const res = await createCoil(validCoil())

        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({
            id: 1,
            folio: 9054,
            materialId,
            invoice: "F-12345",
            coilNumber: "R-7788",
            weightKg: 1000,
            widthMm: 475,
            thicknessMm: 1.75,
            feedMm: 260,
            grossWeightKg: 1.69658125,
            scrapPercent: 2,
            strokes: 589,
            status: "available",
            inactiveReason: null,
            material: { id: materialId, code: "AC-CMAL3004LR" }
        })
    })

    it("saves the gross weight with 10 decimals, as on the label", async () => {
        await createCoil(validCoil())

        const [rows] = await db.query('SELECT "grossWeightKg"::text AS gross FROM steel_coils')

        expect(rows).toEqual([{ gross: "1.6965812500" }])
    })

    it("returns every required field it is missing", async () => {
        const res = await createCoil({})

        expect(res.status).toBe(400)
        expect(res.body.errors.map((e: { path: string }) => e.path)).toEqual([
            "folio",
            "materialId",
            "invoice",
            "coilNumber",
            "weightKg",
            "widthMm",
            "thicknessMm",
            "feedMm"
        ])
    })

    it("trims the invoice and the coil number", async () => {
        const res = await createCoil(validCoil({ invoice: "  F-1  ", coilNumber: " R-1 " }))

        expect(res.body.data.invoice).toBe("F-1")
        expect(res.body.data.coilNumber).toBe("R-1")
    })

    it("rejects an empty invoice", async () => {
        const res = await createCoil(validCoil({ invoice: "   " }))

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Invoice cannot be empty", path: "invoice" }
        ])
    })

    it("rejects a folio that is not a whole number from 1", async () => {
        for (const folio of [0, -5, 1.5, "9054"]) {
            const res = await createCoil(validCoil({ folio }))

            expect(res.status).toBe(400)
            expect(res.body.errors[0].path).toBe("folio")
        }
    })

    it("rejects measures sent as text, zero, negative, below or above their limits", async () => {
        const cases = [
            { weightKg: "1000" },
            { weightKg: 0 },
            { widthMm: -475 },
            { weightKg: 0.99 },
            { widthMm: 9.9999 },
            { thicknessMm: 0.09 },
            { feedMm: 9.9999 },
            { thicknessMm: 1e-7 },
            { thicknessMm: 51 },
            { feedMm: 6000.0001 },
            { weightKg: 50000.01 }
        ]
        for (const change of cases) {
            const res = await createCoil(validCoil(change))

            expect(res.status).toBe(400)
            expect(res.body.errors[0].path).toBe(Object.keys(change)[0])
        }
    })

    it("accepts the smallest measures, with a gross weight above 0", async () => {
        const res = await createCoil(
            validCoil({ weightKg: 1, widthMm: 10, thicknessMm: 0.1, feedMm: 10 })
        )

        expect(res.status).toBe(201)
        expect(res.body.data.grossWeightKg).toBe(0.0000785)
        expect(res.body.data.strokes).toBe(12738)
    })

    it("rejects more decimals than each column keeps", async () => {
        const weight = await createCoil(validCoil({ weightKg: 1000.123 }))
        const width = await createCoil(validCoil({ widthMm: 475.12345 }))

        expect(weight.body.errors[0].path).toBe("weightKg")
        expect(width.body.errors[0].path).toBe("widthMm")
    })

    it("keeps the scrap the user sends, from 0 up to 99.99", async () => {
        const zero = await createCoil(validCoil({ folio: 1, scrapPercent: 0 }))
        const custom = await createCoil(validCoil({ folio: 2, scrapPercent: 3.5 }))
        const tooHigh = await createCoil(validCoil({ folio: 3, scrapPercent: 100 }))

        expect(zero.body.data.scrapPercent).toBe(0)
        expect(custom.body.data.scrapPercent).toBe(3.5)
        expect(tooHigh.status).toBe(400)
        expect(tooHigh.body.errors[0].path).toBe("scrapPercent")
    })

    it("always starts as available, whatever status is sent", async () => {
        const res = await createCoil(validCoil({ status: "consumed" }))

        expect(res.body.data.status).toBe("available")
    })

    it("returns 409 when the folio already exists", async () => {
        await createCoil(validCoil())
        const res = await createCoil(validCoil({ coilNumber: "R-9999" }))

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "folio_taken", msg: "Folio already exists", path: "folio" }
        ])
    })

    it("returns 400 when the material does not exist", async () => {
        const res = await createCoil(validCoil({ materialId: 999 }))

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "material_does_not_exist", msg: "Material does not exist", path: "materialId" }
        ])
    })

    it("returns 400 when the material is inactive", async () => {
        const inactive = await Material.create({ code: "AC-VIEJO", isActive: false })
        const res = await createCoil(validCoil({ materialId: inactive.id }))

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "material_inactive", msg: "Material is inactive", path: "materialId" }
        ])
    })
})

describe("GET /api/coils", () => {
    beforeEach(async () => {
        const galv = await Material.create({ code: "AC-GALV0254" })
        await createCoil(validCoil({ folio: 9054 }))
        await createCoil(validCoil({ folio: 9172, invoice: "F-500", coilNumber: "R-1" }))
        await createCoil(validCoil({ folio: 9178, materialId: galv.id, coilNumber: "R-5000" }))
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Oxidado" })
    })

    it("lists the coils from the newest folio, with their material", async () => {
        const res = await request(server).get("/api/coils")

        expect(res.status).toBe(200)
        expect(folios(res)).toEqual([9178, 9172, 9054])
        expect(res.body.data[0].material.code).toBe("AC-GALV0254")
        expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 3, totalPages: 1 })
    })

    it("filters by status", async () => {
        const res = await request(server).get("/api/coils?status=inactive")

        expect(folios(res)).toEqual([9054])
    })

    it("filters by material", async () => {
        const res = await request(server).get(`/api/coils?materialId=${materialId}`)

        expect(folios(res)).toEqual([9172, 9054])
    })

    it("searches part of the folio, the invoice or the coil number", async () => {
        const byFolio = await request(server).get("/api/coils?search=917")
        const byInvoice = await request(server).get("/api/coils?search=f-5")
        const byCoilNumber = await request(server).get("/api/coils?search=5000")

        expect(folios(byFolio)).toEqual([9178, 9172])
        expect(folios(byInvoice)).toEqual([9172])
        expect(folios(byCoilNumber)).toEqual([9178])
    })

    it("paginates with page and limit", async () => {
        const res = await request(server).get("/api/coils?page=2&limit=2")

        expect(folios(res)).toEqual([9054])
        expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 })
    })

    it("gives the last page for a page past it", async () => {
        const res = await request(server).get("/api/coils?page=9&limit=2")

        expect(folios(res)).toEqual([9054])
        expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 })
    })

    it("returns 400 for an unknown status", async () => {
        const res = await request(server).get("/api/coils?status=lost")

        expect(res.status).toBe(400)
        expect(res.body.errors[0].path).toBe("status")
    })
})

describe("GET /api/coils/:id", () => {
    it("returns the coil with its material and strokes", async () => {
        await createCoil(validCoil())

        const res = await request(server).get("/api/coils/1")

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ folio: 9054, strokes: 589 })
        expect(res.body.data.material.code).toBe("AC-CMAL3004LR")
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server).get("/api/coils/999")

        expect(res.status).toBe(404)
        expect(res.body.errors).toEqual([{ code: "coil_not_found", msg: "Coil not found" }])
    })

    it("returns 400 for an invalid id", async () => {
        const res = await request(server).get("/api/coils/abc")

        expect(res.status).toBe(400)
    })
})

describe("strokes of a coil", () => {
    it("does not lose one when the weight is an exact multiple of its gross weight", async () => {
        // 133.45 kg ÷ 0.0785 kg = 1700, and 1699.9999999999998 in floating point
        const res = await createCoil(
            validCoil({ weightKg: 133.45, widthMm: 100, thicknessMm: 1, feedMm: 100 })
        )

        expect(res.status).toBe(201)
        expect(res.body.data.strokes).toBe(1700)
    })
})

describe("PUT /api/coils/:id", () => {
    beforeEach(async () => {
        await createCoil(validCoil())
    })

    it("corrects the label data and recomputes the gross weight with the same feed", async () => {
        const res = await request(server)
            .put("/api/coils/1")
            .send(withoutFeed(validCoil({ widthMm: 500, scrapPercent: 3 })))

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({
            widthMm: 500,
            feedMm: 260,
            grossWeightKg: 1.785875,
            scrapPercent: 3
        })
    })

    it("refuses to change the feed", async () => {
        const res = await request(server)
            .put("/api/coils/1")
            .send({ ...validCoil(), scrapPercent: 2 })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Feed cannot change", path: "feedMm" }
        ])
    })

    it("requires the scrap", async () => {
        const res = await request(server).put("/api/coils/1").send(withoutFeed(validCoil()))

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Scrap is required", path: "scrapPercent" }
        ])
    })

    it("keeps the status", async () => {
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Oxidado" })

        const res = await request(server)
            .put("/api/coils/1")
            .send(withoutFeed(validCoil({ scrapPercent: 2, status: "available" })))

        expect(res.body.data.status).toBe("inactive")
    })

    it("returns 409 when the folio belongs to another coil", async () => {
        await createCoil(validCoil({ folio: 9172 }))

        const res = await request(server)
            .put("/api/coils/2")
            .send(withoutFeed(validCoil({ folio: 9054, scrapPercent: 2 })))

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "folio_taken", msg: "Folio already exists", path: "folio" }
        ])
    })

    it("refuses to move the coil to an inactive material", async () => {
        const inactive = await Material.create({ code: "AC-VIEJO", isActive: false })

        const res = await request(server)
            .put("/api/coils/1")
            .send(withoutFeed(validCoil({ materialId: inactive.id, scrapPercent: 2 })))

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "material_inactive", msg: "Material is inactive", path: "materialId" }
        ])
    })

    it("keeps its own material even after that material is deactivated", async () => {
        await Material.update({ isActive: false }, { where: { id: materialId } })

        const res = await request(server)
            .put("/api/coils/1")
            .send(withoutFeed(validCoil({ invoice: "F-999", scrapPercent: 2 })))

        expect(res.status).toBe(200)
        expect(res.body.data.invoice).toBe("F-999")
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server)
            .put("/api/coils/999")
            .send(withoutFeed(validCoil({ scrapPercent: 2 })))

        expect(res.status).toBe(404)
    })
})

describe("PATCH /api/coils/:id/deactivate and /reactivate", () => {
    beforeEach(async () => {
        await createCoil(validCoil())
    })

    it("deactivates the coil with its reason", async () => {
        const res = await request(server)
            .patch("/api/coils/1/deactivate")
            .send({ reason: "  Rollo oxidado  " })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ status: "inactive", inactiveReason: "Rollo oxidado" })
    })

    it("requires a reason", async () => {
        const res = await request(server).patch("/api/coils/1/deactivate").send({ reason: " " })

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Reason cannot be empty", path: "reason" }
        ])
    })

    it("returns 409 when it is already inactive", async () => {
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Oxidado" })
        const res = await request(server).patch("/api/coils/1/deactivate").send({ reason: "Otra" })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "coil_already_inactive", msg: "Coil is already inactive" }
        ])
    })

    it("refuses to deactivate a coil in process or consumed", async () => {
        for (const [status, code] of [
            ["in_process", "coil_in_process_stays"],
            ["consumed", "coil_consumed_stays"]
        ]) {
            await SteelCoil.update({ status }, { where: { id: 1 } })
            const res = await request(server).patch("/api/coils/1/deactivate").send({ reason: "X" })

            expect(res.status).toBe(409)
            expect(res.body.errors).toEqual([expect.objectContaining({ code })])
        }
    })

    it("reactivates an inactive coil as available and clears the reason", async () => {
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Oxidado" })

        const res = await request(server).patch("/api/coils/1/reactivate")

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ status: "available", inactiveReason: null })
    })

    it("returns 409 when reactivating a coil that is not inactive", async () => {
        const res = await request(server).patch("/api/coils/1/reactivate")

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            { code: "coil_not_inactive", msg: "Coil is not inactive" }
        ])
    })

    it("returns 404 when it does not exist", async () => {
        const res = await request(server).patch("/api/coils/999/reactivate")

        expect(res.status).toBe(404)
    })
})

describe("a material with coils", () => {
    beforeEach(async () => {
        await createCoil(validCoil())
    })

    it("cannot change its code", async () => {
        const res = await request(server)
            .put(`/api/materials/${materialId}`)
            .send({ code: "AC-OTRO", isActive: true })

        expect(res.status).toBe(409)
        expect(res.body.errors).toEqual([
            {
                code: "material_code_fixed",
                msg: "Code cannot change: the material has coils",
                path: "code"
            }
        ])
    })

    it("can still change its description and be deactivated", async () => {
        const res = await request(server)
            .put(`/api/materials/${materialId}`)
            .send({ code: "ac-cmal3004lr", description: "Rolado en frío", isActive: false })

        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ description: "Rolado en frío", isActive: false })
    })
})

describe("coil notes", () => {
    it("saves the notes trimmed, and empty or missing as null", async () => {
        const withNotes = await createCoil(validCoil({ folio: 1, notes: "  Etiqueta rota  " }))
        const empty = await createCoil(validCoil({ folio: 2, notes: "   " }))
        const missing = await createCoil(validCoil({ folio: 3 }))

        expect(withNotes.body.data.notes).toBe("Etiqueta rota")
        expect(empty.body.data.notes).toBeNull()
        expect(missing.body.data.notes).toBeNull()
    })

    it("rejects notes longer than 255 characters", async () => {
        const res = await createCoil(validCoil({ notes: "a".repeat(256) }))

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            { code: "invalid_value", msg: "Notes must be up to 255 characters", path: "notes" }
        ])
    })

    it("changes the notes on PUT, and clears them when they are not sent", async () => {
        await createCoil(validCoil({ notes: "Etiqueta rota" }))

        const changed = await request(server)
            .put("/api/coils/1")
            .send(withoutFeed(validCoil({ scrapPercent: 2, notes: "En el rack 3" })))
        const cleared = await request(server)
            .put("/api/coils/1")
            .send(withoutFeed(validCoil({ scrapPercent: 2 })))

        expect(changed.body.data.notes).toBe("En el rack 3")
        expect(cleared.body.data.notes).toBeNull()
    })
})

describe("GET /api/coils?registeredFrom=&registeredTo=", () => {
    // Registered at these UTC times; the plant is UTC−6
    async function registerAt(folio: number, createdAt: string) {
        await createCoil(validCoil({ folio }))
        await db.query('UPDATE steel_coils SET "createdAt" = :createdAt WHERE folio = :folio', {
            replacements: { createdAt, folio }
        })
    }

    beforeEach(async () => {
        await registerAt(1, "2026-11-28T18:00:00Z") // Nov 28, 12:00 at the plant
        await registerAt(2, "2026-11-30T02:00:00Z") // Nov 29, 20:00 at the plant
        await registerAt(3, "2026-11-30T15:00:00Z") // Nov 30, 09:00 at the plant
    })

    it("counts both days, from the start of the first to the end of the last", async () => {
        const res = await request(server).get(
            "/api/coils?registeredFrom=2026-11-28&registeredTo=2026-11-29"
        )

        expect(folios(res)).toEqual([2, 1])
    })

    it("uses the plant's day, not the UTC day", async () => {
        const res = await request(server).get(
            "/api/coils?registeredFrom=2026-11-29&registeredTo=2026-11-29"
        )

        expect(folios(res)).toEqual([2])
    })

    it("accepts only one end of the range", async () => {
        const from = await request(server).get("/api/coils?registeredFrom=2026-11-29")
        const to = await request(server).get("/api/coils?registeredTo=2026-11-28")

        expect(folios(from)).toEqual([3, 2])
        expect(folios(to)).toEqual([1])
    })

    it("works with the other filters", async () => {
        await request(server).patch("/api/coils/1/deactivate").send({ reason: "Oxidado" })
        await request(server).patch("/api/coils/2/deactivate").send({ reason: "Oxidado" })

        const res = await request(server).get(
            "/api/coils?registeredFrom=2026-11-29&status=inactive"
        )

        expect(folios(res)).toEqual([2])
    })

    it("returns 400 for a date that is not YYYY-MM-DD or does not exist", async () => {
        for (const date of ["29/11/2026", "2026-11-31", "2026-02-30", "hoy"]) {
            const res = await request(server).get(`/api/coils?registeredFrom=${date}`)

            expect(res.status).toBe(400)
            expect(res.body.errors).toEqual([
                {
                    code: "invalid_value",
                    msg: "registeredFrom must be a date as YYYY-MM-DD",
                    path: "registeredFrom"
                }
            ])
        }
    })

    it("returns 400 when the range ends before it starts", async () => {
        const res = await request(server).get(
            "/api/coils?registeredFrom=2026-11-30&registeredTo=2026-11-29"
        )

        expect(res.status).toBe(400)
        expect(res.body.errors).toEqual([
            {
                code: "invalid_value",
                msg: "registeredTo cannot be before registeredFrom",
                path: "registeredTo"
            }
        ])
    })
})

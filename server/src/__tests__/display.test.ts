import http from "http"
import type { AddressInfo } from "net"
import supertest from "supertest"
import request, { signIn } from "./fixtures/signedIn"
import server from "../server"
import db from "../config/db"
import Material from "../models/Material.model"
import SteelCoil, { grossWeight } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import PartNumber from "../models/PartNumber.model"
import { onPressEvent, PressEvent } from "../domain/pressEvents"

const KEY = "llave-de-pantallas"

// Only the clock is fake: 2 December 2026 at 9:00 in the plant
const nine = new Date("2026-12-02T15:00:00Z")
beforeAll(async () => {
    jest.useFakeTimers({
        now: nine,
        doNotFake: [
            "hrtime",
            "nextTick",
            "performance",
            "queueMicrotask",
            "setImmediate",
            "clearImmediate",
            "setInterval",
            "clearInterval",
            "setTimeout",
            "clearTimeout"
        ]
    })
    await db.sync({ force: true })
    await signIn()
})

afterAll(async () => {
    jest.useRealTimers()
    await db.close()
})

// The plant's clock, minutes after 9:00 of 2 December
const at = (minutes: number) => jest.setSystemTime(new Date(nine.getTime() + minutes * 60000))

// Ids, by creation order: presses 4 (1) and 7 (2); die TRP-CO-ALB-3004-LR (1, LR, both presses)
// with a left (1) and a right (2) part number; coils 9054 and 9055, 1000 kg
beforeEach(async () => {
    at(0)
    process.env.DISPLAY_KEY = KEY
    await SteelCoil.truncate({ cascade: true, restartIdentity: true })
    await Material.truncate({ cascade: true, restartIdentity: true })
    await PartNumber.truncate({ cascade: true, restartIdentity: true })
    await Die.truncate({ cascade: true, restartIdentity: true })
    await Press.truncate({ cascade: true, restartIdentity: true })

    const material = await Material.create({ code: "AC-CMAL3004LR" })
    const presses = [await Press.create({ number: 4 }), await Press.create({ number: 7 })]
    const lr = await Die.create({ name: "TRP-CO-ALB-3004-LR", kind: "LR", piecesPerStroke: 1 })
    await lr.$set("presses", presses)
    await PartNumber.create({
        code: "ESB3004I-AA",
        name: "Soporte izquierdo",
        dieId: lr.id,
        position: "left"
    })
    await PartNumber.create({
        code: "ESB3004D-AA",
        name: "Soporte derecho",
        dieId: lr.id,
        position: "right"
    })
    for (const folio of [9054, 9055]) {
        await SteelCoil.create({
            folio,
            materialId: material.id,
            invoice: "F-12345",
            coilNumber: `R-${folio}`,
            weightKg: 1000,
            widthMm: 475,
            thicknessMm: 1.75,
            feedMm: 260,
            grossWeightKg: grossWeight(475, 1.75, 260)
        })
    }
})

// An order of the LR die on press 4 (id 1), or on press 7 (id 2)
const openOrder = (number: number, pressId = 1, coilFolio = 9054) =>
    request(server)
        .post("/api/orders")
        .send({ number, dieId: 1, pressId, shift: 1, coilFolio })
        .expect(201)

const hourOf = (hour: number, firstPart = 1) => ({
    hour,
    shift: 1,
    parts: [
        { orderPartId: firstPart, pieces: 300, scrapPieces: 2 },
        { orderPartId: firstPart + 1, pieces: 290, scrapPieces: 3 }
    ]
})

const captureHour = (orderId: number, hour: number, firstPart = 1) =>
    request(server).post(`/api/orders/${orderId}/hours`).send(hourOf(hour, firstPart)).expect(201)

// The screen asks with the key, not a session
const screen = async (number = 4) =>
    (await supertest(server).get(`/api/display/presses/${number}?key=${KEY}`).expect(200)).body.data

describe("GET /api/display/presses/:number", () => {
    it("needs the screens' key, not a session", async () => {
        await supertest(server).get("/api/display/presses/4").expect(403)
        const wrong = await supertest(server).get("/api/display/presses/4?key=otra").expect(403)
        expect(wrong.body.errors[0].code).toBe("wrong_screen_key")
        // A session alone does not open it either
        await request(server).get("/api/display/presses/4").expect(403)
    })

    it("is off while the server has no key", async () => {
        delete process.env.DISPLAY_KEY
        const response = await supertest(server).get(`/api/display/presses/4?key=${KEY}`)
        expect(response.status).toBe(503)
        expect(response.body.errors[0].code).toBe("screens_off")
    })

    it("turns down a number that is not a press", async () => {
        await supertest(server).get(`/api/display/presses/0?key=${KEY}`).expect(400)
        const missing = await supertest(server).get(`/api/display/presses/9?key=${KEY}`).expect(404)
        expect(missing.body.errors[0].code).toBe("press_not_found")
    })

    it("is idle on a press that never had an order", async () => {
        expect(await screen()).toEqual({
            press: { id: 1, number: 4 },
            staleAfterHours: 2,
            status: "idle",
            order: null,
            lastOrder: null
        })
    })

    it("is producing with an open order, naming its parts and never their pieces", async () => {
        await openOrder(9972)
        at(30)
        await captureHour(1, 9)

        const data = await screen()
        expect(data.status).toBe("producing")
        expect(data.order).toMatchObject({
            number: 9972,
            lot: "3360419054",
            shift: 1,
            die: { name: "TRP-CO-ALB-3004-LR" },
            lastHour: 9,
            lastCaptureAt: new Date(nine.getTime() + 30 * 60000).toISOString(),
            openedAt: nine.toISOString()
        })
        expect(data.order.parts).toEqual([
            { position: "left", partNumber: { code: "ESB3004I-AA", name: "Soporte izquierdo" } },
            { position: "right", partNumber: { code: "ESB3004D-AA", name: "Soporte derecho" } }
        ])
        expect(JSON.stringify(data)).not.toMatch(/pieces/i)
        // The other press has nothing open
        expect((await screen(7)).status).toBe("idle")
    })

    it("is paused after 2 hours with no hour, and producing again with the next one", async () => {
        await openOrder(9972)
        at(120)
        expect((await screen()).status).toBe("producing")
        at(121)
        expect((await screen()).status).toBe("paused")

        await captureHour(1, 10)
        expect((await screen()).status).toBe("producing")
        at(121 + 121)
        expect((await screen()).status).toBe("paused")
    })

    it("is idle again once the order closes, with the order it closed", async () => {
        await openOrder(9972)
        await captureHour(1, 9)
        at(60)
        await request(server).patch("/api/orders/1/close").send({ steelFinished: true }).expect(200)

        const data = await screen()
        expect(data.status).toBe("idle")
        expect(data.order).toBeNull()
        expect(data.lastOrder).toEqual({
            number: 9972,
            closedAt: new Date(nine.getTime() + 60 * 60000).toISOString(),
            parts: [
                {
                    position: "left",
                    partNumber: { code: "ESB3004I-AA", name: "Soporte izquierdo" }
                },
                { position: "right", partNumber: { code: "ESB3004D-AA", name: "Soporte derecho" } }
            ]
        })
    })
})

describe("press events", () => {
    let events: PressEvent[]
    let stop: () => void
    beforeEach(() => {
        events = []
        stop = onPressEvent((event) => events.push(event))
    })
    afterEach(() => stop())

    it("tells what happened on which press, once it is saved", async () => {
        await openOrder(9972, 2)
        await captureHour(1, 9)
        await request(server).put("/api/orders/1/hours/1").send(hourOf(9)).expect(200)
        await request(server).delete("/api/orders/1/hours/1").expect(204)
        await captureHour(1, 10)
        await request(server).patch("/api/orders/1/close").send({ steelFinished: true }).expect(200)
        await openOrder(9973, 1, 9055)
        await request(server)
            .patch("/api/orders/2/deactivate")
            .send({ reason: "Error de captura" })
            .expect(200)

        expect(events).toEqual([
            { pressId: 2, action: "order_opened" },
            { pressId: 2, action: "hour_captured" },
            { pressId: 2, action: "hour_corrected" },
            { pressId: 2, action: "hour_deleted" },
            { pressId: 2, action: "hour_captured" },
            { pressId: 2, action: "order_closed" },
            { pressId: 1, action: "order_opened" },
            { pressId: 1, action: "order_deactivated" }
        ])
    })

    it("tells nothing when the change is turned down", async () => {
        await openOrder(9972)
        events.length = 0
        // Closing without hours, and an hour after the order is taken out
        await request(server).patch("/api/orders/1/close").send({ steelFinished: true }).expect(409)
        await request(server)
            .patch("/api/orders/1/deactivate")
            .send({ reason: "Error de captura" })
            .expect(200)
        await request(server).post("/api/orders/1/hours").send(hourOf(9)).expect(409)

        expect(events).toEqual([{ pressId: 1, action: "order_deactivated" }])
    })
})

describe("GET /api/display/presses/:number/events", () => {
    let listening: http.Server
    let base: string
    beforeEach(async () => {
        listening = await new Promise<http.Server>((resolve) => {
            const started = server.listen(0, () => resolve(started))
        })
        base = `http://127.0.0.1:${(listening.address() as AddressInfo).port}`
    })
    afterEach(async () => {
        listening.closeAllConnections()
        await new Promise((resolve) => listening.close(resolve))
    })

    // Opens the stream of a press and gathers what comes, until the test is done with it
    const openStream = (number: number) =>
        new Promise<{ response: http.IncomingMessage; text: () => string; close: () => void }>(
            (resolve, reject) => {
                const req = http.get(`${base}/api/display/presses/${number}/events?key=${KEY}`)
                req.on("response", (response) => {
                    let text = ""
                    response.setEncoding("utf8")
                    response.on("data", (chunk) => (text += chunk))
                    resolve({ response, text: () => text, close: () => req.destroy() })
                })
                req.on("error", reject)
            }
        )

    const until = async (check: () => boolean) => {
        for (let i = 0; i < 50 && !check(); i++) {
            await new Promise((resolve) => setTimeout(resolve, 20))
        }
    }

    it("sends a change for its own press only", async () => {
        const press4 = await openStream(4)
        expect(press4.response.statusCode).toBe(200)
        expect(press4.response.headers["content-type"]).toBe("text/event-stream")
        await until(() => press4.text().includes("retry: 5000"))

        // Press 7 first, then press 4
        await openOrder(9973, 2, 9055)
        await openOrder(9972)
        await until(() => press4.text().includes("event: change"))
        press4.close()

        const changes = press4.text().match(/event: change\ndata: .*\n\n/g)
        expect(changes).toEqual(['event: change\ndata: {"action":"order_opened"}\n\n'])
    })

    it("needs the key before it opens", async () => {
        const response = await supertest(server).get("/api/display/presses/4/events?key=otra")
        expect(response.status).toBe(403)
    })
})

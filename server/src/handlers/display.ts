import { RequestHandler } from "express"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import PartNumber from "../models/PartNumber.model"
import Die from "../models/Die.model"
import { onPressEvent } from "../domain/pressEvents"
import { hoursOf, STALE_AFTER_HOURS } from "./home"

const HOUR_MS = 60 * 60 * 1000
// A comment line now and then, so a proxy or the browser does not take a quiet stream for a
// dead one
const KEEP_ALIVE_MS = 25_000
// How long the browser waits to connect again when the stream drops
const RETRY_MS = 5_000

// The part numbers of an order, by side: what a screen names, without its pieces
const partsInclude = {
    model: ProductionOrderPart,
    attributes: ["id", "position"],
    include: [{ model: PartNumber, attributes: ["id", "code", "name"] }],
    separate: true,
    order: [["position", "ASC"]] as [string, string][]
}

const sides = (order: ProductionOrder) =>
    (order.parts ?? []).map((part) => ({
        position: part.position,
        partNumber: { code: part.partNumber!.code, name: part.partNumber!.name }
    }))

// What the screen of a press shows: producing while it has an open order whose hours keep
// coming, paused when no hour came in STALE_AFTER_HOURS (counted from the last capture or, without
// hours, from when it was opened), idle without an open order. Never its pieces: the screen says
// what is being made, not how much
export const getPressDisplay: RequestHandler = async (req, res) => {
    const press = req.press!
    const now = new Date()
    // There should be one; if two were open, the newest is the one on the press
    const order = await ProductionOrder.findOne({
        where: { pressId: press.id, status: "open" },
        attributes: ["id", "number", "lot", "shift", "createdAt"],
        include: [{ model: Die, attributes: ["id", "name"] }, partsInclude],
        order: [["createdAt", "DESC"]]
    })

    if (!order) {
        const last = await ProductionOrder.findOne({
            where: { pressId: press.id, status: "closed" },
            attributes: ["id", "number", "closedAt"],
            include: [partsInclude],
            order: [["closedAt", "DESC"]]
        })
        return res.json({
            data: {
                press: { id: press.id, number: press.number },
                staleAfterHours: STALE_AFTER_HOURS,
                status: "idle",
                order: null,
                lastOrder: last && {
                    number: last.number,
                    closedAt: last.closedAt,
                    parts: sides(last)
                }
            }
        })
    }

    const { hours } = await hoursOf([order.id])
    const own = hours[0]
    const lastCaptureAt = own ? new Date(own.lastCaptureAt) : null
    const since = lastCaptureAt ?? order.createdAt
    const stale = now.getTime() - since.getTime() > STALE_AFTER_HOURS * HOUR_MS
    res.json({
        data: {
            press: { id: press.id, number: press.number },
            staleAfterHours: STALE_AFTER_HOURS,
            status: stale ? "paused" : "producing",
            order: {
                number: order.number,
                lot: order.lot,
                shift: order.shift,
                openedAt: order.createdAt,
                die: { name: order.die!.name },
                parts: sides(order),
                lastHour: own?.lastHour ?? null,
                lastCaptureAt
            },
            lastOrder: null
        }
    })
}

// Server-Sent Events: a "change" each time something happens on the press, until the screen
// goes away. Only that it changed; the screen asks getPressDisplay again
export const streamPressDisplay: RequestHandler = (req, res) => {
    const pressId = req.press!.id
    res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive"
    })
    res.write(`retry: ${RETRY_MS}\n\n`)

    const stop = onPressEvent((event) => {
        if (event.pressId !== pressId) return
        res.write(`event: change\ndata: ${JSON.stringify({ action: event.action })}\n\n`)
    })
    const keepAlive = setInterval(() => res.write(": keep-alive\n\n"), KEEP_ALIVE_MS)
    req.on("close", () => {
        clearInterval(keepAlive)
        stop()
    })
}

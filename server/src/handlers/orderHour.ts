import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import db from "../config/db"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import ProductionOrderHourPart from "../models/ProductionOrderHourPart.model"
import { lockedStatus } from "./orderLock"

type HourPart = { orderPartId: number; pieces: number; scrapPieces: number }

const hourParts = {
    model: ProductionOrderHourPart,
    attributes: ["id", "orderPartId", "pieces", "scrapPieces"],
    separate: true,
    order: [["orderPartId", "ASC"]] as [string, string][]
}

// Hours change only while the order is open: a closed or inactive order keeps them fixed
function closedError(order: ProductionOrder) {
    return order.status === "open" ? null : { msg: "Hours change only while the order is open" }
}

// Every part number of the order, each once: an hour says what each one gave, 0 included
function partsError(order: ProductionOrder, parts: HourPart[]) {
    const expected = (order.parts ?? []).map((part) => part.id).sort((a, b) => a - b)
    const given = parts.map((part) => part.orderPartId).sort((a, b) => a - b)
    const same = expected.length === given.length && expected.every((id, i) => id === given[i])
    return same ? null : { msg: "Parts must be the order's part numbers, each once", path: "parts" }
}

const closedConflict = { status: 409, error: { msg: "Hours change only while the order is open" } }

// The checks every write does, in the order the user should hear them. They answer quickly;
// each write checks the status again under the order's lock
function writeError(order: ProductionOrder, parts?: HourPart[]) {
    const closed = closedError(order)
    if (closed) return { status: 409, error: closed }
    const wrongParts = parts && partsError(order, parts)
    if (wrongParts) return { status: 400, error: wrongParts }
    return null
}

// Captures one clock hour of an open order
export const createOrderHour: RequestHandler<{ id: string }> = async (req, res) => {
    const order = req.order!
    const { hour, shift, parts } = matchedData(req) as {
        hour: number
        shift: number
        parts: HourPart[]
    }
    const problem = writeError(order, parts)
    if (problem) {
        return res.status(problem.status).json({ errors: [problem.error] })
    }

    const created = await db.transaction(async (transaction) => {
        if ((await lockedStatus(order.id, transaction)) !== "open") return null
        const orderHour = await ProductionOrderHour.create(
            { orderId: order.id, hour, shift },
            { transaction }
        )
        await ProductionOrderHourPart.bulkCreate(
            parts.map((part) => ({ ...part, hourId: orderHour.id })),
            { transaction }
        )
        return orderHour
    })
    if (!created) {
        return res.status(closedConflict.status).json({ errors: [closedConflict.error] })
    }
    await created.reload({ include: [hourParts] })
    res.status(201).json({ data: created })
}

// Corrects an hour: its hour, shift and numbers, all at once
export const updateOrderHour: RequestHandler<{ id: string; hourId: string }> = async (req, res) => {
    const order = req.order!
    const orderHour = req.orderHour!
    const { hour, shift, parts } = matchedData(req) as {
        hour: number
        shift: number
        parts: HourPart[]
    }
    const problem = writeError(order, parts)
    if (problem) {
        return res.status(problem.status).json({ errors: [problem.error] })
    }

    const updated = await db.transaction(async (transaction) => {
        if ((await lockedStatus(order.id, transaction)) !== "open") return false
        await orderHour.update({ hour, shift }, { transaction })
        await ProductionOrderHourPart.destroy({ where: { hourId: orderHour.id }, transaction })
        await ProductionOrderHourPart.bulkCreate(
            parts.map((part) => ({ ...part, hourId: orderHour.id })),
            { transaction }
        )
        return true
    })
    if (!updated) {
        return res.status(closedConflict.status).json({ errors: [closedConflict.error] })
    }
    await orderHour.reload({ include: [hourParts] })
    res.json({ data: orderHour })
}

// Takes out an hour captured by mistake
export const deleteOrderHour: RequestHandler<{ id: string; hourId: string }> = async (req, res) => {
    const problem = writeError(req.order!)
    if (problem) {
        return res.status(problem.status).json({ errors: [problem.error] })
    }
    const deleted = await db.transaction(async (transaction) => {
        if ((await lockedStatus(req.order!.id, transaction)) !== "open") return false
        await req.orderHour!.destroy({ transaction })
        return true
    })
    if (!deleted) {
        return res.status(closedConflict.status).json({ errors: [closedConflict.error] })
    }
    res.status(204).end()
}

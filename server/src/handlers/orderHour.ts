import { Request, RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Transaction } from "sequelize"
import db from "../config/db"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import ProductionOrderHourPart from "../models/ProductionOrderHourPart.model"
import { recordChange, Snapshot } from "../domain/changeLog"
import { lockedStatus } from "../domain/orderLock"
import { apiError } from "../domain/errors"
import { pressChanged } from "../domain/pressEvents"

type HourPart = { orderPartId: number; pieces: number; scrapPieces: number }

// What an hour sends. Only the fields of each part are taken: the rest of what came in the body,
// like an id, would be saved with them
function readHour(req: Request) {
    const { hour, shift, parts } = matchedData(req) as {
        hour: number
        shift: number
        parts: HourPart[]
    }
    return {
        hour,
        shift,
        parts: parts.map(({ orderPartId, pieces, scrapPieces }) => ({
            orderPartId,
            pieces,
            scrapPieces
        }))
    }
}

const hourParts = {
    model: ProductionOrderHourPart,
    attributes: ["id", "orderPartId", "pieces", "scrapPieces"],
    separate: true,
    order: [["orderPartId", "ASC"]] as [string, string][]
}

// Hours change only while the order is open: a closed or inactive order keeps them fixed
function closedError(order: ProductionOrder) {
    return order.status === "open" ? null : apiError("order_hours_fixed")
}

// Every part number of the order, each once: an hour says what each one gave, 0 included
function partsError(order: ProductionOrder, parts: HourPart[]) {
    const expected = (order.parts ?? []).map((part) => part.id).sort((a, b) => a - b)
    const given = parts.map((part) => part.orderPartId).sort((a, b) => a - b)
    const same = expected.length === given.length && expected.every((id, i) => id === given[i])
    return same ? null : apiError("wrong_parts", "parts")
}

const closedConflict = { status: 409, error: apiError("order_hours_fixed") }

// The checks every write does, in the order the user should hear them. They answer quickly;
// each write checks the status again under the order's lock
function writeError(order: ProductionOrder, parts?: HourPart[]) {
    const closed = closedError(order)
    if (closed) return { status: 409, error: closed }
    const wrongParts = parts && partsError(order, parts)
    if (wrongParts) return { status: 400, error: wrongParts }
    return null
}

// An hour with the pieces and scrap of each side, as pieces.left or scrapPieces.center
function snapshot(
    order: ProductionOrder,
    orderHour: Pick<ProductionOrderHour, "hour" | "shift">,
    parts: HourPart[]
): Snapshot {
    const values: Snapshot = { hour: orderHour.hour, shift: orderHour.shift }
    for (const { id, position } of order.parts ?? []) {
        const part = parts.find((part) => part.orderPartId === id)
        values[`pieces.${position}`] = part?.pieces
        values[`scrapPieces.${position}`] = part?.scrapPieces
    }
    return values
}

const partsOf = (orderHour: ProductionOrderHour, transaction: Transaction) =>
    ProductionOrderHourPart.findAll({ where: { hourId: orderHour.id }, transaction })

// Captures one clock hour of an open order
export const createOrderHour: RequestHandler<{ id: string }> = async (req, res) => {
    const order = req.order!
    const { hour, shift, parts } = readHour(req)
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
        await recordChange(
            req,
            {
                entity: "order",
                entityId: order.id,
                label: order.number,
                action: "hour_captured",
                after: snapshot(order, orderHour, parts),
                detail: { hourId: orderHour.id, hour }
            },
            transaction
        )
        return orderHour
    })
    if (!created) {
        return res.status(closedConflict.status).json({ errors: [closedConflict.error] })
    }
    pressChanged({ pressId: order.pressId, action: "hour_captured" })
    await created.reload({ include: [hourParts] })
    res.status(201).json({ data: created })
}

// Corrects an hour: its hour, shift and numbers, all at once
export const updateOrderHour: RequestHandler<{ id: string; hourId: string }> = async (req, res) => {
    const order = req.order!
    const orderHour = req.orderHour!
    const { hour, shift, parts } = readHour(req)
    const problem = writeError(order, parts)
    if (problem) {
        return res.status(problem.status).json({ errors: [problem.error] })
    }

    const updated = await db.transaction(async (transaction) => {
        if ((await lockedStatus(order.id, transaction)) !== "open") return false
        const before = snapshot(order, orderHour, await partsOf(orderHour, transaction))
        await orderHour.update({ hour, shift }, { transaction })
        await ProductionOrderHourPart.destroy({ where: { hourId: orderHour.id }, transaction })
        await ProductionOrderHourPart.bulkCreate(
            parts.map((part) => ({ ...part, hourId: orderHour.id })),
            { transaction }
        )
        await recordChange(
            req,
            {
                entity: "order",
                entityId: order.id,
                label: order.number,
                action: "hour_corrected",
                before,
                after: snapshot(order, orderHour, parts),
                detail: { hourId: orderHour.id, hour }
            },
            transaction
        )
        return true
    })
    if (!updated) {
        return res.status(closedConflict.status).json({ errors: [closedConflict.error] })
    }
    pressChanged({ pressId: order.pressId, action: "hour_corrected" })
    await orderHour.reload({ include: [hourParts] })
    res.json({ data: orderHour })
}

// Takes out an hour captured by mistake
export const deleteOrderHour: RequestHandler<{ id: string; hourId: string }> = async (req, res) => {
    const order = req.order!
    const orderHour = req.orderHour!
    const problem = writeError(order)
    if (problem) {
        return res.status(problem.status).json({ errors: [problem.error] })
    }
    const deleted = await db.transaction(async (transaction) => {
        if ((await lockedStatus(order.id, transaction)) !== "open") return false
        const before = snapshot(order, orderHour, await partsOf(orderHour, transaction))
        await orderHour.destroy({ transaction })
        await recordChange(
            req,
            {
                entity: "order",
                entityId: order.id,
                label: order.number,
                action: "hour_deleted",
                before,
                detail: { hourId: orderHour.id, hour: orderHour.hour }
            },
            transaction
        )
        return true
    })
    if (!deleted) {
        return res.status(closedConflict.status).json({ errors: [closedConflict.error] })
    }
    pressChanged({ pressId: order.pressId, action: "hour_deleted" })
    res.status(204).end()
}

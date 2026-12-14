import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal, WhereOptions } from "sequelize"
import db from "../config/db"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import { diesInclude } from "../models/includes"
import { recordChange } from "./changeLog"

// How many active dies can run on each press. Counted in the same query as the presses
const activeDieCount = literal(
    `(SELECT COUNT(*)::int FROM die_presses JOIN dies ON dies.id = die_presses."dieId" WHERE die_presses."pressId" = "Press"."id" AND dies."isActive")`
)

// How many orders use each press: open or closed. A deactivated one was a mistake and does not
// count. Their lots carry the press's number, so while it has any the number stays
export const pressOrderCount = literal(
    `(SELECT COUNT(*)::int FROM production_orders WHERE production_orders."pressId" = "Press"."id" AND production_orders.status <> 'inactive')`
)

// Every press at once, in number order: the number goes from 1 to 99, so the list
// never needs pages or a search
export const getPresses: RequestHandler = async (req, res) => {
    const { includeInactive } = matchedData(req)

    const where: WhereOptions<Press> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }

    const presses = await Press.findAll({
        where,
        attributes: {
            include: [
                [activeDieCount, "dieCount"],
                [pressOrderCount, "orderCount"]
            ]
        },
        order: [["number", "ASC"]]
    })
    res.json({ data: presses })
}

export const getPressById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.press })
}

const snapshot = (press: Press) => ({
    number: press.number,
    notes: press.notes,
    isActive: press.isActive
})

export const createPress: RequestHandler = async (req, res) => {
    const { number, notes, isActive } = matchedData(req)
    const press = await db.transaction(async (transaction) => {
        const created = await Press.create(
            { number, notes: notes || null, isActive: isActive ?? true },
            { transaction }
        )
        await recordChange(
            req,
            {
                entity: "press",
                entityId: created.id,
                label: created.number,
                action: "created",
                after: snapshot(created)
            },
            transaction
        )
        return created
    })
    res.status(201).json({ data: press })
}

// A press that open or closed orders use keeps its number: their lots carry it. Its notes and
// whether it is active can still change
export const updatePress: RequestHandler<{ id: string }> = async (req, res) => {
    const { number, notes, isActive } = matchedData(req)
    const press = req.press!
    if (number !== press.number && Number(press.get("orderCount")) > 0) {
        return res.status(409).json({
            errors: [{ msg: "Number cannot change: the press is in orders", path: "number" }]
        })
    }
    await db.transaction(async (transaction) => {
        const before = snapshot(press)
        await press.update({ number, notes: notes || null, isActive }, { transaction })
        await recordChange(
            req,
            {
                entity: "press",
                entityId: press.id,
                label: press.number,
                action: "edited",
                before,
                after: snapshot(press)
            },
            transaction
        )
    })
    await press.reload({
        attributes: { include: [[pressOrderCount, "orderCount"]] },
        include: [diesInclude],
        order: [[{ model: Die, as: "dies" }, "name", "ASC"]]
    })
    res.json({ data: press })
}

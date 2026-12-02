import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal, WhereOptions } from "sequelize"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import { diesInclude } from "../models/includes"

// How many active dies can run on each press. Counted in the same query as the presses
const activeDieCount = literal(
    `(SELECT COUNT(*)::int FROM die_presses JOIN dies ON dies.id = die_presses."dieId" WHERE die_presses."pressId" = "Press"."id" AND dies."isActive")`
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
        attributes: { include: [[activeDieCount, "dieCount"]] },
        order: [["number", "ASC"]]
    })
    res.json({ data: presses })
}

export const getPressById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.press })
}

export const createPress: RequestHandler = async (req, res) => {
    const { number, notes, isActive } = matchedData(req)
    const press = await Press.create({
        number,
        notes: notes || null,
        isActive: isActive ?? true
    })
    res.status(201).json({ data: press })
}

// The number will be locked once orders use the press, like the code of a material with coils
export const updatePress: RequestHandler<{ id: string }> = async (req, res) => {
    const { number, notes, isActive } = matchedData(req)
    const press = req.press!
    await press.update({ number, notes: notes || null, isActive })
    await press.reload({
        include: [diesInclude],
        order: [[{ model: Die, as: "dies" }, "name", "ASC"]]
    })
    res.json({ data: press })
}

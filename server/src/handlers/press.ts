import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { WhereOptions } from "sequelize"
import Press from "../models/Press.model"

// Every press at once, in number order: the number goes from 1 to 99, so the list
// never needs pages or a search
export const getPresses: RequestHandler = async (req, res) => {
    const { includeInactive } = matchedData(req)

    const where: WhereOptions<Press> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }

    const presses = await Press.findAll({ where, order: [["number", "ASC"]] })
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
    res.json({ data: press })
}

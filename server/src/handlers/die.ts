import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, WhereOptions } from "sequelize"
import Die from "../models/Die.model"
import PartNumber from "../models/PartNumber.model"
import { partNumbersInclude } from "../models/includes"
import { likeContains } from "./search"

export const getDies: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search } = matchedData(req)
    const offset = (page - 1) * limit

    const where: WhereOptions<Die> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }
    // A search matches the die name or the code of one of its part numbers
    if (search) {
        const pattern = { [Op.iLike]: likeContains(search) }
        const parts = await PartNumber.findAll({
            attributes: ["dieId"],
            where: { code: pattern, dieId: { [Op.ne]: null } }
        })
        Object.assign(where, {
            [Op.or]: [{ name: pattern }, { id: parts.map((part) => part.dieId!) }]
        })
    }

    const { count, rows } = await Die.findAndCountAll({
        where,
        include: [partNumbersInclude],
        order: [["name", "ASC"]],
        limit,
        offset
    })
    res.json({
        data: rows,
        meta: {
            page,
            limit,
            total: count,
            totalPages: Math.ceil(count / limit)
        }
    })
}

export const getDieById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.die })
}

export const createDie: RequestHandler = async (req, res) => {
    const { name, kind, piecesPerStroke, speedGpm, notes, isActive } = matchedData(req)
    const die = await Die.create({
        name,
        kind,
        piecesPerStroke,
        speedGpm: speedGpm ?? null,
        notes: notes || null,
        isActive: isActive ?? true
    })
    await die.reload({ include: [partNumbersInclude] })
    res.status(201).json({ data: die })
}

// A die with part numbers keeps its kind: their positions (left and right, or center)
// depend on it. The pieces per stroke can still change
export const updateDie: RequestHandler<{ id: string }> = async (req, res) => {
    const { name, kind, piecesPerStroke, speedGpm, notes, isActive } = matchedData(req)
    const die = req.die!
    if (kind !== die.kind) {
        const partNumbers = await PartNumber.count({ where: { dieId: die.id } })
        if (partNumbers > 0) {
            return res.status(409).json({
                errors: [{ msg: "Kind cannot change: the die has part numbers", path: "kind" }]
            })
        }
    }
    await die.update({
        name,
        kind,
        piecesPerStroke,
        speedGpm: speedGpm ?? null,
        notes: notes || null,
        isActive
    })
    await die.reload({ include: [partNumbersInclude] })
    res.json({ data: die })
}

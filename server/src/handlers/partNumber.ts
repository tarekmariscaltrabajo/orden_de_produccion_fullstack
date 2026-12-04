import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, WhereOptions } from "sequelize"
import Die from "../models/Die.model"
import PartNumber, { PartPosition } from "../models/PartNumber.model"
import { dieInclude } from "../models/includes"
import { likeContains } from "./search"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import { stockOf } from "./finishedProduct"
import { activeFirst, sortOrder, SortColumns, text } from "./sort"

// A part number can only be put on a die that exists and is active, in a position
// the die has: left or right on an LR die, center on a C die
async function dieError(dieId: number, position: PartPosition) {
    const die = await Die.findByPk(dieId)
    if (!die) return { msg: "Die does not exist", path: "dieId" }
    if (!die.isActive) return { msg: "Die is inactive", path: "dieId" }
    if (die.kind === "LR" && position === "center") {
        return { msg: "An LR die takes a left or a right piece", path: "position" }
    }
    if (die.kind === "C" && position !== "center") {
        return { msg: "A C die takes a center piece", path: "position" }
    }
    return null
}

// The columns the list can be sorted by
export const partNumberSorts: SortColumns = {
    code: [text("PartNumber.code")],
    name: [text("PartNumber.name")],
    die: [text("die.name")],
    stock: [stockOf('"PartNumber"."id"')],
    status: [activeFirst("PartNumber.isActive")]
}

export const getPartNumbers: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search, sort, direction } = matchedData(req)
    const offset = (page - 1) * limit

    const where: WhereOptions<PartNumber> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }
    // A search matches the code, the name or the name of the die
    if (search) {
        const pattern = likeContains(search)
        Object.assign(where, {
            [Op.or]: [
                { code: { [Op.iLike]: pattern } },
                { name: { [Op.iLike]: pattern } },
                { "$die.name$": { [Op.iLike]: pattern } }
            ]
        })
    }

    // Each one with its finished product stock, which the catalog shows but never takes
    const { count, rows } = await PartNumber.findAndCountAll({
        attributes: { include: [[stockOf('"PartNumber"."id"'), "stockPieces"]] },
        where,
        include: [dieInclude],
        order: sortOrder(partNumberSorts, [["code", "ASC"]], sort, direction),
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

export const getPartNumberById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.partNumber })
}

export const createPartNumber: RequestHandler = async (req, res) => {
    const { code, name, notes, isActive, dieId, position } = matchedData(req)
    if (dieId) {
        const error = await dieError(dieId, position)
        if (error) return res.status(400).json({ errors: [error] })
    }
    const partNumber = await PartNumber.create({
        code,
        name,
        notes: notes || null,
        isActive: isActive ?? true,
        dieId: dieId ?? null,
        position: position ?? null
    })
    await partNumber.reload({ include: [dieInclude] })
    res.status(201).json({ data: partNumber })
}

// Without dieId and position the part number keeps its die, so a form that does not
// show the die cannot take it off by mistake. Both null take it off. The die is checked
// again only when it or the position changes, so a part number whose die was
// deactivated can still be edited
export const updatePartNumber: RequestHandler<{ id: string }> = async (req, res) => {
    const { code, name, notes, isActive, dieId, position } = matchedData(req)
    const partNumber = req.partNumber!
    // Its orders name it by its code, and so do its labels: once in an order, the code stays
    if (code !== partNumber.code) {
        const orders = await ProductionOrderPart.count({ where: { partNumberId: partNumber.id } })
        if (orders > 0) {
            return res.status(409).json({
                errors: [
                    {
                        msg: "The code cannot change once the part number is in orders",
                        path: "code"
                    }
                ]
            })
        }
    }
    const keepsDie = req.body.dieId === undefined && req.body.position === undefined
    const changes = { code, name, notes: notes || null, isActive }
    if (!keepsDie) {
        const dieChanged = (dieId ?? null) !== partNumber.dieId
        const positionChanged = (position ?? null) !== partNumber.position
        if (dieId && (dieChanged || positionChanged)) {
            const error = await dieError(dieId, position)
            if (error) return res.status(400).json({ errors: [error] })
        }
        Object.assign(changes, { dieId: dieId ?? null, position: position ?? null })
    }
    await partNumber.update(changes)
    await partNumber.reload({ include: [dieInclude] })
    res.json({ data: partNumber })
}

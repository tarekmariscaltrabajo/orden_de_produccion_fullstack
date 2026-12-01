import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, WhereOptions } from "sequelize"
import PartNumber from "../models/PartNumber.model"
import { likeContains } from "./search"

export const getPartNumbers: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search } = matchedData(req)
    const offset = (page - 1) * limit

    const where: WhereOptions<PartNumber> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }
    if (search) {
        const pattern = likeContains(search)
        Object.assign(where, {
            [Op.or]: [{ code: { [Op.iLike]: pattern } }, { name: { [Op.iLike]: pattern } }]
        })
    }

    const { count, rows } = await PartNumber.findAndCountAll({
        where,
        order: [["code", "ASC"]],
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
    const { code, name, notes, isActive } = matchedData(req)
    const partNumber = await PartNumber.create({
        code,
        name,
        notes: notes || null,
        isActive: isActive ?? true
    })
    res.status(201).json({ data: partNumber })
}

export const updatePartNumber: RequestHandler<{ id: string }> = async (req, res) => {
    const { code, name, notes, isActive } = matchedData(req)
    const partNumber = req.partNumber!
    await partNumber.update({ code, name, notes: notes || null, isActive })
    res.json({ data: partNumber })
}

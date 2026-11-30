import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import Material from "../models/Material.model"

export const getMaterials: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive } = matchedData(req)
    const offset = (page - 1) * limit

    const { count, rows } = await Material.findAndCountAll({
        where: includeInactive === "true" ? {} : { isActive: true },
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

export const getMaterialById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.material })
}

export const createMaterial: RequestHandler = async (req, res) => {
    const { code, description, isActive } = matchedData(req)
    const material = await Material.create({
        code,
        description: description || null,
        isActive: isActive ?? true
    })
    res.status(201).json({ data: material })
}

export const updateMaterial: RequestHandler<{ id: string }> = async (req, res) => {
    const { code, description, isActive } = matchedData(req)
    await req.material!.update({ code, description: description || null, isActive })
    res.json({ data: req.material })
}

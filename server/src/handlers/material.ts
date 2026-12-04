import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal, Op, WhereOptions } from "sequelize"
import Material from "../models/Material.model"
import SteelCoil from "../models/SteelCoil.model"
import { likeContains } from "./search"
import { activeFirst, sortOrder, SortColumns, text } from "./sort"

// How many coils of each material are in use: every status but inactive. Counted in the same
// query as the page of materials
const activeCoilCount = literal(
    `(SELECT COUNT(*)::int FROM steel_coils WHERE steel_coils."materialId" = "Material"."id" AND steel_coils.status <> 'inactive')`
)

// The columns the list can be sorted by: coils counts those in use, as the list shows
export const materialSorts: SortColumns = {
    code: [text("Material.code")],
    description: [text("Material.description")],
    coils: [activeCoilCount],
    status: [activeFirst("Material.isActive")]
}

export const getMaterials: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search, sort, direction } = matchedData(req)
    const offset = (page - 1) * limit

    const where: WhereOptions<Material> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }
    if (search) {
        const pattern = likeContains(search)
        Object.assign(where, {
            [Op.or]: [{ code: { [Op.iLike]: pattern } }, { description: { [Op.iLike]: pattern } }]
        })
    }

    const { count, rows } = await Material.findAndCountAll({
        where,
        attributes: { include: [[activeCoilCount, "coilCount"]] },
        order: sortOrder(materialSorts, [["code", "ASC"]], sort, direction),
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

// A material that coils already use keeps its code, so the traceability of those coils
// does not change. Its description and whether it is active can still change
export const updateMaterial: RequestHandler<{ id: string }> = async (req, res) => {
    const { code, description, isActive } = matchedData(req)
    const material = req.material!
    if (code !== material.code) {
        const coils = await SteelCoil.count({ where: { materialId: material.id } })
        if (coils > 0) {
            return res.status(409).json({
                errors: [{ msg: "Code cannot change: the material has coils", path: "code" }]
            })
        }
    }
    await material.update({ code, description: description || null, isActive })
    res.json({ data: req.material })
}

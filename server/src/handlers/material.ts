import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal, Op, WhereOptions } from "sequelize"
import db from "../config/db"
import Material from "../models/Material.model"
import SteelCoil from "../models/SteelCoil.model"
import { materialDieInclude } from "../models/includes"
import { recordChange } from "../domain/changeLog"
import { likeContains } from "../domain/search"
import { activeFirst, sortOrder, SortColumns, text } from "../domain/sort"
import { findPage } from "../domain/pagination"
import { apiError } from "../domain/errors"

// How many coils of each material are in use: every status but inactive. Counted in the same
// query as the page of materials
const activeCoilCount = literal(
    `(SELECT COUNT(*)::int FROM steel_coils WHERE steel_coils."materialId" = "Material"."id" AND steel_coils.status <> 'inactive')`
)

// The columns the list can be sorted by: coils counts those in use, as the list shows. The
// die by its name, materials without one last
export const materialSorts: SortColumns = {
    code: [text("Material.code")],
    description: [text("Material.description")],
    die: [text("die.name")],
    coils: [activeCoilCount],
    status: [activeFirst("Material.isActive")]
}

export const getMaterials: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search, sort, direction } = matchedData(req)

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

    const { rows, meta } = await findPage(page, limit, (window) =>
        Material.findAndCountAll({
            where,
            attributes: { include: [[activeCoilCount, "coilCount"]] },
            include: [materialDieInclude],
            order: sortOrder(materialSorts, [["code", "ASC"]], sort, direction),
            ...window
        })
    )
    res.json({
        data: rows,
        meta
    })
}

export const getMaterialById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.material })
}

const snapshot = (material: Material) => ({
    code: material.code,
    description: material.description,
    isActive: material.isActive
})

export const createMaterial: RequestHandler = async (req, res) => {
    const { code, description, isActive } = matchedData(req)
    const material = await db.transaction(async (transaction) => {
        const created = await Material.create(
            { code, description: description || null, isActive: isActive ?? true },
            { transaction }
        )
        await recordChange(
            req,
            {
                entity: "material",
                entityId: created.id,
                label: created.code,
                action: "created",
                after: snapshot(created)
            },
            transaction
        )
        return created
    })
    // A new material has no die yet: the die picks it
    res.status(201).json({ data: { ...material.toJSON(), die: null } })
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
                errors: [apiError("material_code_fixed", "code")]
            })
        }
    }
    await db.transaction(async (transaction) => {
        const before = snapshot(material)
        await material.update({ code, description: description || null, isActive }, { transaction })
        await recordChange(
            req,
            {
                entity: "material",
                entityId: material.id,
                label: material.code,
                action: "edited",
                before,
                after: snapshot(material)
            },
            transaction
        )
    })
    res.json({ data: req.material })
}

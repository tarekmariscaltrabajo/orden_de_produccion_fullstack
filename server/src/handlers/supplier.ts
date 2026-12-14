import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal, Op, Sequelize, WhereOptions } from "sequelize"
import db from "../config/db"
import SteelCoil from "../models/SteelCoil.model"
import Supplier from "../models/Supplier.model"
import { recordChange } from "../domain/changeLog"
import { likeContains } from "../domain/search"
import { activeFirst, sortOrder, SortColumns, text } from "../domain/sort"
import { findPage } from "../domain/pagination"
import { apiError } from "../domain/errors"

// How many coils of each supplier are in use: every status but inactive, as for materials
const activeCoilCount = literal(
    `(SELECT COUNT(*)::int FROM steel_coils WHERE steel_coils."supplierId" = "Supplier"."id" AND steel_coils.status <> 'inactive')`
)

export const supplierSorts: SortColumns = {
    name: [text("Supplier.name")],
    notes: [text("Supplier.notes")],
    coils: [activeCoilCount],
    status: [activeFirst("Supplier.isActive")]
}

// Another supplier with the same name, without minding capitals: "TERNIUM" is "Ternium"
async function sameName(name: string, exceptId?: number) {
    return Supplier.findOne({
        where: {
            [Op.and]: [
                Sequelize.where(Sequelize.fn("lower", Sequelize.col("name")), name.toLowerCase()),
                ...(exceptId ? [{ id: { [Op.ne]: exceptId } }] : [])
            ]
        }
    })
}

const nameTaken = { errors: [apiError("name_taken", "name")] }

export const getSuppliers: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search, sort, direction } = matchedData(req)

    const where: WhereOptions<Supplier> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }
    if (search) {
        const pattern = likeContains(search)
        Object.assign(where, {
            [Op.or]: [{ name: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }]
        })
    }

    const { rows, meta } = await findPage(page, limit, (window) =>
        Supplier.findAndCountAll({
            where,
            attributes: { include: [[activeCoilCount, "coilCount"]] },
            order: sortOrder(supplierSorts, [["name", "ASC"]], sort, direction),
            ...window
        })
    )
    res.json({ data: rows, meta })
}

export const getSupplierById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.supplier })
}

const snapshot = (supplier: Supplier) => ({
    name: supplier.name,
    notes: supplier.notes,
    isActive: supplier.isActive
})

export const createSupplier: RequestHandler = async (req, res) => {
    const { name, notes, isActive } = matchedData(req)
    if (await sameName(name)) {
        return res.status(409).json(nameTaken)
    }
    const supplier = await db.transaction(async (transaction) => {
        const created = await Supplier.create(
            { name, notes: notes || null, isActive: isActive ?? true },
            { transaction }
        )
        await recordChange(
            req,
            {
                entity: "supplier",
                entityId: created.id,
                label: created.name,
                action: "created",
                after: snapshot(created)
            },
            transaction
        )
        return created
    })
    res.status(201).json({ data: supplier })
}

// Unlike a material's code, the name can change even with coils: the coils keep their supplier
export const updateSupplier: RequestHandler<{ id: string }> = async (req, res) => {
    const { name, notes, isActive } = matchedData(req)
    const supplier = req.supplier!
    if (await sameName(name, supplier.id)) {
        return res.status(409).json(nameTaken)
    }
    await db.transaction(async (transaction) => {
        const before = snapshot(supplier)
        await supplier.update({ name, notes: notes || null, isActive }, { transaction })
        await recordChange(
            req,
            {
                entity: "supplier",
                entityId: supplier.id,
                label: supplier.name,
                action: "edited",
                before,
                after: snapshot(supplier)
            },
            transaction
        )
    })
    res.json({ data: supplier })
}

// The supplier of the last coil of a material that came with one, while it is active: a new
// coil of that material most likely comes from it too. Null when there is none
export const getLastSupplierOfMaterial: RequestHandler = async (req, res) => {
    const { materialId } = matchedData(req) as { materialId: number }
    const coil = await SteelCoil.findOne({
        where: { materialId, supplierId: { [Op.ne]: null } },
        attributes: ["id"],
        include: [{ model: Supplier, where: { isActive: true } }],
        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"]
        ]
    })
    res.json({ data: coil?.supplier ?? null })
}

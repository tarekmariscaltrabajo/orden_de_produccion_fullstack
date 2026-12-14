import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, Sequelize, WhereOptions } from "sequelize"
import db from "../config/db"
import Die, { DIE_KINDS } from "../models/Die.model"
import PartNumber from "../models/PartNumber.model"
import Press from "../models/Press.model"
import Material from "../models/Material.model"
import { dieMaterialInclude, partNumbersInclude, pressesInclude } from "../models/includes"
import { recordChange } from "../domain/changeLog"
import { likeContains } from "../domain/search"
import { activeFirst, column, rank, sortOrder, SortColumns, text } from "../domain/sort"
import { findPage } from "../domain/pagination"

// What is wrong with the presses picked for a die, if anything. Each press must exist and
// be active; one the die already runs on can stay even after it was deactivated
async function pressesError(pressIds: number[], current: number[] = []) {
    const added = pressIds.filter((id) => !current.includes(id))
    if (added.length === 0) return undefined
    const presses = await Press.findAll({ where: { id: added } })
    if (presses.length < added.length) return { msg: "Press does not exist", path: "pressIds" }
    if (presses.some((press) => !press.isActive)) {
        return { msg: "Press is inactive", path: "pressIds" }
    }
    return undefined
}

// What is wrong with the material picked for a die, if anything. It must exist and be active,
// and be of no other die: a batch of coils is ordered for one die. The one the die has can
// stay even after it was deactivated. null takes the material away
async function materialError(materialId: number | null | undefined, die?: Die) {
    if (materialId === undefined || materialId === null) return undefined
    if (materialId === die?.materialId) return undefined
    const material = await Material.findByPk(materialId)
    if (!material) return { status: 400, msg: "Material does not exist", path: "materialId" }
    if (!material.isActive) return { status: 400, msg: "Material is inactive", path: "materialId" }
    const owner = await Die.findOne({ where: { materialId }, attributes: ["id", "name"] })
    if (owner && owner.id !== die?.id) {
        return {
            status: 409,
            msg: "Material belongs to another die",
            path: "materialId",
            details: { dieId: owner.id, dieName: owner.name }
        }
    }
    return undefined
}

const dieIncludes = [partNumbersInclude, pressesInclude, dieMaterialInclude]

// Each die with its presses in number order
const dieOrder = [
    ["name", "ASC"],
    [{ model: Press, as: "presses" }, "number", "ASC"]
] as const

// The code of a die's material, without minding capitals. As a subquery: the page of dies is
// taken in a subquery of its own, because of the presses, which cannot see the material's join
const dieMaterialCode = Sequelize.literal(
    `(SELECT lower(m."code") FROM "materials" m WHERE m."id" = "Die"."materialId")`
)

// The columns the list can be sorted by. The type goes LR first, then C1, C2, C4. The
// material by its code, dies without one last
export const dieSorts: SortColumns = {
    name: [text("Die.name")],
    type: [rank("Die.kind", DIE_KINDS), column("Die.piecesPerStroke")],
    material: [dieMaterialCode],
    status: [activeFirst("Die.isActive")]
}

export const getDies: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search, sort, direction } = matchedData(req)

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

    // distinct: the presses join repeats a die once per press, and the count must not
    const { rows, meta } = await findPage(page, limit, (window) =>
        Die.findAndCountAll({
            where,
            include: dieIncludes,
            order: sortOrder(dieSorts, [...dieOrder] as never, sort, direction),
            distinct: true,
            ...window
        })
    )
    res.json({
        data: rows,
        meta
    })
}

export const getDieById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.die })
}

// With its presses and material already loaded
const snapshot = (die: Die) => ({
    name: die.name,
    kind: die.kind,
    piecesPerStroke: die.piecesPerStroke,
    speedGpm: die.speedGpm,
    material: die.material?.code,
    presses: (die.presses ?? []).map((press) => press.number).join(", ") || null,
    notes: die.notes,
    isActive: die.isActive
})

export const createDie: RequestHandler = async (req, res) => {
    const {
        name,
        kind,
        piecesPerStroke,
        speedGpm,
        notes,
        isActive,
        pressIds = [],
        materialId
    } = matchedData(req)
    const error = await pressesError(pressIds)
    if (error) {
        return res.status(400).json({ errors: [error] })
    }
    const materialProblem = await materialError(materialId)
    if (materialProblem) {
        const { status, ...problem } = materialProblem
        return res.status(status).json({ errors: [problem] })
    }

    const die = await db.transaction(async (transaction) => {
        const created = await Die.create(
            {
                name,
                kind,
                piecesPerStroke,
                speedGpm: speedGpm ?? null,
                notes: notes || null,
                isActive: isActive ?? true,
                materialId: materialId ?? null
            },
            { transaction }
        )
        await created.$set("presses", pressIds, { transaction })
        await created.reload({ include: dieIncludes, order: dieOrder as never, transaction })
        await recordChange(
            req,
            {
                entity: "die",
                entityId: created.id,
                label: created.name,
                action: "created",
                after: snapshot(created)
            },
            transaction
        )
        return created
    })
    res.status(201).json({ data: die })
}

// A die with part numbers keeps its type, kind and pieces per stroke together (a C2 stays a
// C2): the positions of its part numbers depend on the kind, and the pieces on what it makes.
// Without pressIds the die keeps its presses, so a form that does not show them leaves them
export const updateDie: RequestHandler<{ id: string }> = async (req, res) => {
    const { name, kind, piecesPerStroke, speedGpm, notes, isActive, pressIds, materialId } =
        matchedData(req)
    const die = req.die!
    const kindChanges = kind !== die.kind
    const piecesChange = piecesPerStroke !== die.piecesPerStroke
    if (kindChanges || piecesChange) {
        const partNumbers = await PartNumber.count({ where: { dieId: die.id } })
        if (partNumbers > 0) {
            const errors = []
            if (kindChanges) {
                errors.push({ msg: "Kind cannot change: the die has part numbers", path: "kind" })
            }
            if (piecesChange) {
                errors.push({
                    msg: "Pieces per stroke cannot change: the die has part numbers",
                    path: "piecesPerStroke"
                })
            }
            return res.status(409).json({ errors })
        }
    }
    if (pressIds) {
        const current = (die.presses ?? []).map((press) => press.id)
        const error = await pressesError(pressIds, current)
        if (error) {
            return res.status(400).json({ errors: [error] })
        }
    }
    const materialProblem = await materialError(materialId, die)
    if (materialProblem) {
        const { status, ...problem } = materialProblem
        return res.status(status).json({ errors: [problem] })
    }

    await db.transaction(async (transaction) => {
        const before = snapshot(die)
        await die.update(
            {
                name,
                kind,
                piecesPerStroke,
                speedGpm: speedGpm ?? null,
                notes: notes || null,
                isActive,
                ...(materialId !== undefined && { materialId })
            },
            { transaction }
        )
        if (pressIds) {
            await die.$set("presses", pressIds, { transaction })
        }
        await die.reload({ include: dieIncludes, order: dieOrder as never, transaction })
        await recordChange(
            req,
            {
                entity: "die",
                entityId: die.id,
                label: die.name,
                action: "edited",
                before,
                after: snapshot(die)
            },
            transaction
        )
    })
    res.json({ data: die })
}

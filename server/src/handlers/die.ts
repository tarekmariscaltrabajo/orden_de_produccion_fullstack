import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, WhereOptions } from "sequelize"
import db from "../config/db"
import Die, { DIE_KINDS } from "../models/Die.model"
import PartNumber from "../models/PartNumber.model"
import Press from "../models/Press.model"
import { partNumbersInclude, pressesInclude } from "../models/includes"
import { likeContains } from "./search"
import { withRepair } from "./dieCard"
import { activeFirst, column, rank, sortOrder, SortColumns, text } from "./sort"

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

// Each die with its presses in number order
const dieOrder = [
    ["name", "ASC"],
    [{ model: Press, as: "presses" }, "number", "ASC"]
] as const

// The columns the list can be sorted by. The type goes LR first, then C1, C2, C4
export const dieSorts: SortColumns = {
    name: [text("Die.name")],
    type: [rank("Die.kind", DIE_KINDS), column("Die.piecesPerStroke")],
    status: [activeFirst("Die.isActive")]
}

export const getDies: RequestHandler = async (req, res) => {
    const {
        page = 1,
        limit = 20,
        includeInactive,
        search,
        inRepair,
        sort,
        direction
    } = matchedData(req)
    const offset = (page - 1) * limit

    const where: WhereOptions<Die> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }
    // Only the dies in repair, or only those that are not
    if (inRepair) where.inRepair = inRepair === "true"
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
    const { count, rows } = await Die.findAndCountAll({
        where,
        include: [partNumbersInclude, pressesInclude],
        order: sortOrder(dieSorts, [...dieOrder] as never, sort, direction),
        distinct: true,
        limit,
        offset
    })
    res.json({
        data: await withRepair(rows),
        meta: {
            page,
            limit,
            total: count,
            totalPages: Math.ceil(count / limit)
        }
    })
}

export const getDieById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: (await withRepair([req.die!]))[0] })
}

export const createDie: RequestHandler = async (req, res) => {
    const {
        name,
        kind,
        piecesPerStroke,
        speedGpm,
        notes,
        isActive,
        pressIds = []
    } = matchedData(req)
    const error = await pressesError(pressIds)
    if (error) {
        return res.status(400).json({ errors: [error] })
    }

    const die = await db.transaction(async (transaction) => {
        const created = await Die.create(
            {
                name,
                kind,
                piecesPerStroke,
                speedGpm: speedGpm ?? null,
                notes: notes || null,
                isActive: isActive ?? true
            },
            { transaction }
        )
        await created.$set("presses", pressIds, { transaction })
        return created
    })
    await die.reload({ include: [partNumbersInclude, pressesInclude], order: dieOrder as never })
    res.status(201).json({ data: (await withRepair([die]))[0] })
}

// A die with part numbers keeps its type, kind and pieces per stroke together (a C2 stays a
// C2): the positions of its part numbers depend on the kind, and the pieces on what it makes.
// Without pressIds the die keeps its presses, so a form that does not show them leaves them
export const updateDie: RequestHandler<{ id: string }> = async (req, res) => {
    const { name, kind, piecesPerStroke, speedGpm, notes, isActive, pressIds } = matchedData(req)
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

    await db.transaction(async (transaction) => {
        await die.update(
            {
                name,
                kind,
                piecesPerStroke,
                speedGpm: speedGpm ?? null,
                notes: notes || null,
                isActive
            },
            { transaction }
        )
        if (pressIds) {
            await die.$set("presses", pressIds, { transaction })
        }
    })
    await die.reload({ include: [partNumbersInclude, pressesInclude], order: dieOrder as never })
    res.json({ data: (await withRepair([die]))[0] })
}

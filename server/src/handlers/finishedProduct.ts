import { Request, RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, QueryTypes, Sequelize, Transaction, WhereOptions } from "sequelize"
import db from "../config/db"
import FinishedProductMovement, { MovementKind } from "../models/FinishedProductMovement.model"
import ChangeLog from "../models/ChangeLog.model"
import PartNumber from "../models/PartNumber.model"
import ProductionOrder from "../models/ProductionOrder.model"
import SteelCoil from "../models/SteelCoil.model"
import User from "../models/User.model"
import { dieInclude } from "../models/includes"
import { plantDay } from "./orderMath"
import { Person, personOf, recordChange } from "./changeLog"
import { likeContains } from "./search"
import { sortOrder, SortColumns, text } from "./sort"
import { findPage } from "./pagination"

// The good pieces of a closed order enter its part numbers' stock, once each, on the plant's
// day it closed. Read again inside the closing, under the order's lock, so they are the hours
// the order closed with
export async function enterProduction(orderId: number, closedAt: Date, transaction: Transaction) {
    const made = await db.query<{ partNumberId: number; pieces: string }>(
        `SELECT op."partNumberId", SUM(hp."pieces") AS "pieces"
        FROM "production_order_parts" op
        JOIN "production_order_hours" h ON h."orderId" = op."orderId"
        JOIN "production_order_hour_parts" hp ON hp."hourId" = h."id" AND hp."orderPartId" = op."id"
        WHERE op."orderId" = :orderId
        GROUP BY op."partNumberId"
        ORDER BY op."partNumberId"`,
        { replacements: { orderId }, type: QueryTypes.SELECT, transaction }
    )
    const entries = made
        .map((row) => ({ partNumberId: row.partNumberId, quantity: Number(row.pieces) }))
        .filter((entry) => entry.quantity > 0)
        .map((entry) => ({
            ...entry,
            kind: "production" as const,
            day: plantDay(closedAt),
            orderId
        }))
    await FinishedProductMovement.bulkCreate(entries, { transaction })
}

// The stock of a part number: the sum of its movements
// The stock of a part number: the sum of its movements, as a whole number
export const stockOf = (column: string) =>
    Sequelize.literal(
        `(SELECT COALESCE(SUM(m."quantity"), 0)::int FROM "finished_product_movements" m WHERE m."partNumberId" = ${column})`
    )

// The good pieces open orders have captured of some part numbers: they enter when each closes
async function openPiecesOf(partNumberIds: number[], transaction?: Transaction) {
    if (partNumberIds.length === 0) return []
    return db.query<{ partNumberId: number; orderId: number; number: number; pieces: string }>(
        `SELECT op."partNumberId", o."id" AS "orderId", o."number", COALESCE(SUM(hp."pieces"), 0) AS "pieces"
        FROM "production_orders" o
        JOIN "production_order_parts" op ON op."orderId" = o."id"
        LEFT JOIN "production_order_hours" h ON h."orderId" = o."id"
        LEFT JOIN "production_order_hour_parts" hp ON hp."hourId" = h."id" AND hp."orderPartId" = op."id"
        WHERE o."status" = 'open' AND op."partNumberId" IN (:partNumberIds)
        GROUP BY op."partNumberId", o."id", o."number"
        ORDER BY o."number"`,
        { replacements: { partNumberIds }, type: QueryTypes.SELECT, transaction }
    )
}

// What the list and the detail say of a movement's order: its number and subfolio
const orderOfMovement = {
    model: ProductionOrder,
    attributes: ["id", "number", "coilSequence"],
    include: [{ model: SteelCoil, attributes: ["id", "folio"] }]
}

function movementBody(movement: FinishedProductMovement) {
    const order = movement.order
    return {
        id: movement.id,
        kind: movement.kind,
        quantity: movement.quantity,
        day: movement.day,
        reference: movement.reference,
        reason: movement.reason,
        order: order
            ? {
                  id: order.id,
                  number: order.number,
                  subfolio: `${order.coil!.folio}.${order.coilSequence}`
              }
            : null,
        createdAt: movement.createdAt
    }
}

// Who made each movement: whoever recorded the exit or the adjustment, or closed the order the
// pieces came from
async function movementPeople(partNumberId: number, movements: FinishedProductMovement[]) {
    const orderIds = movements.flatMap((movement) => movement.orderId ?? [])
    const log = await ChangeLog.findAll({
        where: {
            [Op.or]: [
                { entity: "finished_product", entityId: partNumberId },
                { entity: "order", entityId: orderIds, action: "closed" }
            ]
        },
        attributes: ["id", "entity", "entityId", "detail"],
        include: [{ model: User, attributes: ["id", "name"] }]
    })
    return (movement: FinishedProductMovement): Person =>
        personOf(
            log.find((change) =>
                change.entity === "order"
                    ? change.entityId === movement.orderId
                    : change.detail?.movementId === movement.id
            )?.user
        )
}

// The columns the list can be sorted by: what open orders carry counts their captured good
// pieces, and the last movement goes by its day
export const finishedProductSorts: SortColumns = {
    code: [text("PartNumber.code")],
    die: [text("die.name")],
    stock: [stockOf('"PartNumber"."id"')],
    openPieces: [
        Sequelize.literal(
            `(SELECT COALESCE(SUM(hp."pieces"), 0) FROM "production_orders" o JOIN "production_order_parts" op ON op."orderId" = o."id" JOIN "production_order_hours" h ON h."orderId" = o."id" JOIN "production_order_hour_parts" hp ON hp."hourId" = h."id" AND hp."orderPartId" = op."id" WHERE o."status" = 'open' AND op."partNumberId" = "PartNumber"."id")`
        )
    ],
    lastMovement: [
        Sequelize.literal(
            `(SELECT MAX(m."day") FROM "finished_product_movements" m WHERE m."partNumberId" = "PartNumber"."id")`
        )
    ]
}

// The part numbers with their stock, what open orders carry of them and their last movement.
// Inactive ones only when asked for; stock filters those with pieces or without
export const getFinishedProducts: RequestHandler = async (req, res) => {
    const {
        page = 1,
        limit = 20,
        search,
        stock,
        includeInactive,
        sort,
        direction
    } = matchedData(req)
    const stockColumn = stockOf('"PartNumber"."id"')

    const conditions: WhereOptions<PartNumber>[] = []
    if (includeInactive !== "true") conditions.push({ isActive: true })
    if (search) {
        const pattern = likeContains(search)
        conditions.push({
            [Op.or]: [{ code: { [Op.iLike]: pattern } }, { name: { [Op.iLike]: pattern } }]
        })
    }
    if (stock === "with") conditions.push(Sequelize.where(stockColumn, Op.gt, 0))
    if (stock === "without") conditions.push(Sequelize.where(stockColumn, Op.lte, 0))

    const { rows, meta } = await findPage(page, limit, (window) =>
        PartNumber.findAndCountAll({
            attributes: [
                "id",
                "code",
                "name",
                "position",
                "isActive",
                [stockColumn, "stockPieces"]
            ],
            where: { [Op.and]: conditions },
            include: [dieInclude],
            order: sortOrder(finishedProductSorts, [["code", "ASC"]], sort, direction),
            ...window
        })
    )
    const ids = rows.map((row) => row.id)
    const [open, lastMovements] = await Promise.all([
        openPiecesOf(ids),
        ids.length === 0
            ? []
            : FinishedProductMovement.findAll({
                  where: {
                      id: {
                          [Op.in]: Sequelize.literal(
                              `(SELECT DISTINCT ON ("partNumberId") "id" FROM "finished_product_movements" WHERE "partNumberId" IN (${ids.join(",")}) ORDER BY "partNumberId", "day" DESC, "id" DESC)`
                          )
                      }
                  },
                  include: [orderOfMovement]
              })
    ])

    res.json({
        data: rows.map((row) => {
            const carried = open.filter((entry) => entry.partNumberId === row.id)
            const last = lastMovements.find((movement) => movement.partNumberId === row.id)
            return {
                id: row.id,
                code: row.code,
                name: row.name,
                position: row.position,
                isActive: row.isActive,
                die: row.die,
                stockPieces: Number(row.get("stockPieces")),
                openPieces: carried.reduce((sum, entry) => sum + Number(entry.pieces), 0),
                lastMovement: last ? movementBody(last) : null
            }
        }),
        meta
    })
}

// A part number with its stock, its totals by kind, the open orders that carry it, and its
// movements newest first, each with the stock it left. They go by their day, and on the same
// day in the order they were recorded: an initial count dated before the first order comes
// first, though it was typed later
export const getFinishedProduct: RequestHandler<{ id: string }> = async (req, res) => {
    const partNumber = req.partNumber!
    const [movements, open] = await Promise.all([
        FinishedProductMovement.findAll({
            where: { partNumberId: partNumber.id },
            include: [orderOfMovement],
            order: [
                ["day", "ASC"],
                ["id", "ASC"]
            ]
        }),
        openPiecesOf([partNumber.id])
    ])

    const madeBy = await movementPeople(partNumber.id, movements)

    let balance = 0
    const withBalance = movements.map((movement) => {
        balance += movement.quantity
        return { ...movementBody(movement), by: madeBy(movement), stockAfter: balance }
    })
    const total = (kind: MovementKind) =>
        movements
            .filter((movement) => movement.kind === kind)
            .reduce((sum, movement) => sum + movement.quantity, 0)

    res.json({
        data: {
            id: partNumber.id,
            code: partNumber.code,
            name: partNumber.name,
            position: partNumber.position,
            isActive: partNumber.isActive,
            die: partNumber.die,
            stockPieces: balance,
            totals: {
                production: total("production"),
                exits: -total("exit"),
                adjustments: total("adjustment")
            },
            openOrders: open.map((entry) => ({
                id: entry.orderId,
                number: entry.number,
                pieces: Number(entry.pieces)
            })),
            movements: withBalance.reverse()
        }
    })
}

// An exit or an adjustment, under the part number's lock so two of them cannot both take the
// same pieces. Neither leaves the stock below 0
async function move(
    req: Request,
    partNumber: PartNumber,
    kind: "exit" | "adjustment",
    values: { quantity: number; day: string; reference?: string; reason?: string }
) {
    const partNumberId = partNumber.id
    return db.transaction(async (transaction) => {
        await PartNumber.findByPk(partNumberId, { transaction, lock: transaction.LOCK.UPDATE })
        const stock =
            ((await FinishedProductMovement.sum("quantity", {
                where: { partNumberId },
                transaction
            })) as number | null) ?? 0
        if (stock + values.quantity < 0) return { stock, movement: null }
        const movement = await FinishedProductMovement.create(
            {
                partNumberId,
                kind,
                quantity: values.quantity,
                day: values.day,
                reference: values.reference ?? null,
                reason: values.reason ?? null
            },
            { transaction }
        )
        const { quantity, ...rest } = values
        await recordChange(
            req,
            {
                entity: "finished_product",
                entityId: partNumberId,
                label: partNumber.code,
                action: kind,
                before: { stockPieces: stock },
                after: { stockPieces: stock + quantity, ...rest },
                detail: { movementId: movement.id }
            },
            transaction
        )
        return { stock: stock + quantity, movement }
    })
}

export const createExit: RequestHandler<{ id: string }> = async (req, res) => {
    const { quantity, day, reference } = matchedData(req)
    const { stock, movement } = await move(req, req.partNumber!, "exit", {
        quantity: -quantity,
        day,
        reference
    })
    if (!movement) {
        return res.status(409).json({
            errors: [{ msg: "Not enough stock", path: "quantity", details: { stockPieces: stock } }]
        })
    }
    res.status(201).json({ data: { ...movementBody(movement), stockAfter: stock } })
}

export const createAdjustment: RequestHandler<{ id: string }> = async (req, res) => {
    const { quantity, day, reason } = matchedData(req)
    const { stock, movement } = await move(req, req.partNumber!, "adjustment", {
        quantity,
        day,
        reason
    })
    if (!movement) {
        return res.status(409).json({
            errors: [
                {
                    msg: "The stock cannot go below 0",
                    path: "quantity",
                    details: { stockPieces: stock }
                }
            ]
        })
    }
    res.status(201).json({ data: { ...movementBody(movement), stockAfter: stock } })
}

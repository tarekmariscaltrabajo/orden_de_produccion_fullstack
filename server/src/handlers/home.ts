import { RequestHandler } from "express"
import { Op, QueryTypes } from "sequelize"
import db from "../config/db"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import SteelCoil, { materialInclude } from "../models/SteelCoil.model"
import Press from "../models/Press.model"
import { orderIncludes } from "../models/includes"

// An open order with no hour captured for this long is flagged: either its hours are
// behind, or the paper has not been typed in
export const STALE_AFTER_HOURS = 2
// How many of the latest things the home page shows
export const RECENT_COUNT = 8

const HOUR_MS = 60 * 60 * 1000

// What the hours of some orders add up to: the good pieces of each of their part numbers, and
// for each order how many hours it has, the last one in the plant's day (which starts at 7:00)
// and when an hour was last captured
export async function hoursOf(orderIds: number[]) {
    if (orderIds.length === 0) return { pieces: [], hours: [] }
    const [pieces, hours] = await Promise.all([
        db.query<{ orderPartId: number; pieces: number }>(
            `SELECT hp."orderPartId", SUM(hp."pieces")::int AS "pieces"
            FROM "production_order_hour_parts" hp
            JOIN "production_order_hours" h ON h."id" = hp."hourId"
            WHERE h."orderId" IN (:orderIds)
            GROUP BY hp."orderPartId"`,
            { replacements: { orderIds }, type: QueryTypes.SELECT }
        ),
        db.query<{ orderId: number; hourCount: number; lastHour: number; lastCaptureAt: Date }>(
            `SELECT "orderId", COUNT(*)::int AS "hourCount",
                (ARRAY_AGG("hour" ORDER BY ("hour" + 17) % 24 DESC))[1] AS "lastHour",
                MAX("createdAt") AS "lastCaptureAt"
            FROM "production_order_hours"
            WHERE "orderId" IN (:orderIds)
            GROUP BY "orderId"`,
            { replacements: { orderIds }, type: QueryTypes.SELECT }
        )
    ])
    return { pieces, hours }
}

// The open orders, by press: what each makes against its goal and whether its hours are behind
async function openOrdersAt(now: Date) {
    const orders = await ProductionOrder.findAll({
        where: { status: "open" },
        include: orderIncludes,
        order: [
            [{ model: Press, as: "press" }, "number", "ASC"],
            ["number", "ASC"]
        ]
    })
    const { pieces, hours } = await hoursOf(orders.map((order) => order.id))
    return orders.map((order) => {
        const own = hours.find((row) => row.orderId === order.id)
        const lastCaptureAt = own ? new Date(own.lastCaptureAt) : null
        // Without hours, the time runs from when the order was opened
        const since = lastCaptureAt ?? order.createdAt
        return {
            id: order.id,
            number: order.number,
            shift: order.shift,
            subfolio: order.subfolio,
            press: order.press,
            die: { id: order.die!.id, name: order.die!.name },
            openedAt: order.createdAt,
            parts: (order.parts ?? []).map((part) => ({
                id: part.id,
                position: part.position,
                goalPieces: part.goalPieces,
                pieces: pieces.find((row) => row.orderPartId === part.id)?.pieces ?? 0,
                partNumber: part.partNumber
            })),
            hourCount: own?.hourCount ?? 0,
            lastHour: own?.lastHour ?? null,
            lastCaptureAt,
            stale: now.getTime() - since.getTime() > STALE_AFTER_HOURS * HOUR_MS
        }
    })
}

// What the catalogs still owe before an order can use them: active dies missing an active part
// number in a position (LR: left and right; C: center), active part numbers with no die, and
// active dies with no material yet
async function catalogGaps() {
    const [dies, partNumbers] = await Promise.all([
        db.query<{
            id: number
            name: string
            kind: "LR" | "C"
            materialId: number | null
            positions: string[] | null
        }>(
            `SELECT d."id", d."name", d."kind", d."materialId",
                ARRAY_AGG(p."position"::text) FILTER (WHERE p."isActive") AS "positions"
            FROM "dies" d
            LEFT JOIN "part_numbers" p ON p."dieId" = d."id"
            WHERE d."isActive"
            GROUP BY d."id"
            ORDER BY d."name"`,
            { type: QueryTypes.SELECT }
        ),
        db.query<{ id: number; code: string; name: string }>(
            `SELECT "id", "code", "name" FROM "part_numbers"
            WHERE "isActive" AND "dieId" IS NULL
            ORDER BY "code"`,
            { type: QueryTypes.SELECT }
        )
    ])
    const diesMissingPartNumbers = dies
        .map((die) => {
            const needed = die.kind === "LR" ? ["left", "right"] : ["center"]
            const missing = needed.filter((position) => !(die.positions ?? []).includes(position))
            return { id: die.id, name: die.name, missing }
        })
        .filter((die) => die.missing.length > 0)
    // While the dies of before get theirs: once none is left, the material becomes required
    const diesWithoutMaterial = dies
        .filter((die) => die.materialId === null)
        .map((die) => ({ id: die.id, name: die.name }))
    return { diesMissingPartNumbers, partNumbersWithoutDie: partNumbers, diesWithoutMaterial }
}

type RecentOrder = { id: number; number: number; subfolio: string; pressNumber: number }
const recentOrder = (order: ProductionOrder): RecentOrder => ({
    id: order.id,
    number: order.number,
    subfolio: `${order.coil!.folio}.${order.coilSequence}`,
    pressNumber: order.press!.number
})

// The latest things that happened: orders opened and closed, coils registered and hours
// captured, newest first. A deactivated order was a mistake: it does not show
async function recentEvents() {
    const orderParts = {
        attributes: ["id", "number", "coilSequence", "createdAt", "closedAt"],
        include: [
            { model: SteelCoil, attributes: ["id", "folio"] },
            { model: Press, attributes: ["id", "number"] }
        ],
        limit: RECENT_COUNT
    }
    const [opened, closed, coils, hours] = await Promise.all([
        ProductionOrder.findAll({
            ...orderParts,
            where: { status: { [Op.ne]: "inactive" } },
            order: [["createdAt", "DESC"]]
        }),
        ProductionOrder.findAll({
            ...orderParts,
            where: { status: "closed" },
            order: [["closedAt", "DESC"]]
        }),
        SteelCoil.findAll({
            attributes: ["id", "folio", "createdAt"],
            include: [materialInclude],
            order: [["createdAt", "DESC"]],
            limit: RECENT_COUNT
        }),
        ProductionOrderHour.findAll({
            attributes: ["id", "hour", "createdAt"],
            include: [
                {
                    model: ProductionOrder,
                    attributes: ["id", "number", "coilSequence"],
                    where: { status: { [Op.ne]: "inactive" } },
                    include: [
                        { model: SteelCoil, attributes: ["id", "folio"] },
                        { model: Press, attributes: ["id", "number"] }
                    ]
                }
            ],
            order: [["createdAt", "DESC"]],
            limit: RECENT_COUNT
        })
    ])
    const events = [
        ...opened.map((order) => ({
            kind: "order_opened" as const,
            at: order.createdAt,
            order: recentOrder(order)
        })),
        ...closed.map((order) => ({
            kind: "order_closed" as const,
            at: order.closedAt!,
            order: recentOrder(order)
        })),
        ...coils.map((coil) => ({
            kind: "coil_registered" as const,
            at: coil.createdAt,
            coil: { id: coil.id, folio: coil.folio, materialCode: coil.material!.code }
        })),
        ...hours.map((hour) => ({
            kind: "hour_captured" as const,
            at: hour.createdAt,
            hour: hour.hour,
            order: recentOrder(hour.order!)
        }))
    ]
    return events.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, RECENT_COUNT)
}

// What the home page shows: the open orders on their presses, what is pending and the latest
// things that happened
export const getHome: RequestHandler = async (req, res) => {
    const now = new Date()
    const [openOrders, gaps, recent] = await Promise.all([
        openOrdersAt(now),
        catalogGaps(),
        recentEvents()
    ])
    res.json({
        data: {
            staleAfterHours: STALE_AFTER_HOURS,
            openOrders,
            pending: {
                staleOrders: openOrders
                    .filter((order) => order.stale)
                    .map((order) => ({
                        id: order.id,
                        number: order.number,
                        pressNumber: order.press?.number,
                        hourCount: order.hourCount,
                        since: order.lastCaptureAt ?? order.openedAt
                    })),
                ...gaps
            },
            recent
        }
    })
}

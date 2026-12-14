import { QueryTypes, Sequelize, Transaction } from "sequelize"
import db from "../config/db"
import FinishedProductMovement from "../models/FinishedProductMovement.model"
import { plantDay } from "./orderMath"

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

// The stock of a part number: the sum of its movements, as a whole number
export const stockOf = (column: string) =>
    Sequelize.literal(
        `(SELECT COALESCE(SUM(m."quantity"), 0)::int FROM "finished_product_movements" m WHERE m."partNumberId" = ${column})`
    )

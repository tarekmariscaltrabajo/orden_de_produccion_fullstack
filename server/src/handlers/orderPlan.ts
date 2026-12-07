import { Transaction } from "sequelize"
import SteelCoil, { materialInclude } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import PartNumber, { PartPosition } from "../models/PartNumber.model"
import ProductionOrder from "../models/ProductionOrder.model"
import { goalPieces, lot, plantDay, strokes } from "./orderMath"

// What is wrong with a request, as the API answers it: 400 for something that does not
// exist or is inactive, 409 for a coil that cannot go in a new order now
export type PlanError = {
    status: 400 | 409
    msg: string
    path: string
    details?: Record<string, unknown>
}

const MAX_INT = 2147483647

// The positions a die must have a part number in, by kind
const POSITIONS_BY_KIND: Record<Die["kind"], PartPosition[]> = {
    LR: ["left", "right"],
    C: ["center"]
}

// The steel a coil's next order starts with: the whole coil on its first order, then the
// leftover its last order weighed when it closed. An order closed before closings were
// recorded has no leftover: the whole coil, as before
export function startWeightOf(
    coil: SteelCoil,
    last: Pick<ProductionOrder, "status" | "leftoverKg"> | undefined
) {
    return last?.status === "closed" && last.leftoverKg !== null ? last.leftoverKg : coil.weightKg
}

// What a coil gives the next order made from it, or why it cannot go in one. A coil runs
// with one die only, since its feed is that die's: once it has orders, only their die
export async function coilForOrder(
    coil: SteelCoil,
    dieId: number | undefined,
    transaction?: Transaction
) {
    const orders = await ProductionOrder.findAll({
        where: { coilId: coil.id },
        include: [{ model: Die, attributes: ["id", "name"] }],
        order: [["coilSequence", "DESC"]],
        transaction
    })
    // An inactive order keeps its subfolio: the next one does not take it again
    const coilSequence = orders.length > 0 ? orders[0].coilSequence + 1 : 0
    const used = orders.filter((order) => order.status !== "inactive")
    const open = used.find((order) => order.status === "open")

    let problem: Omit<PlanError, "path" | "status"> | null = null
    if (coil.status === "inactive") {
        problem = { msg: "Coil is inactive" }
    } else if (coil.status === "consumed") {
        problem = { msg: "Coil is consumed" }
    } else if (open) {
        problem = {
            msg: "Coil is in an open order",
            details: { orderId: open.id, orderNumber: open.number }
        }
    } else if (used.length > 0 && dieId !== undefined && used[0].dieId !== dieId) {
        problem = {
            msg: "Coil ran on another die",
            details: { dieId: used[0].dieId, dieName: used[0].die?.name }
        }
    }

    const startWeightKg = startWeightOf(coil, used[0])
    return {
        problem,
        coilSequence,
        startWeightKg,
        strokes: strokes(startWeightKg, coil.grossWeightKg)
    }
}

export type PlanInput = { dieId: number; pressId: number; shift: number; coilFolio: number }

// Everything a new order takes, computed from the die, press, shift and coil, or the first
// thing wrong with them. Nothing is saved
export async function planOrder(input: PlanInput, transaction?: Transaction) {
    const fail = (error: PlanError) => ({ error, plan: null })

    const die = await Die.findByPk(input.dieId, {
        include: [
            { model: PartNumber, attributes: ["id", "code", "name", "position", "isActive"] }
        ],
        transaction
    })
    if (!die) return fail({ status: 400, msg: "Die does not exist", path: "dieId" })
    if (!die.isActive) return fail({ status: 400, msg: "Die is inactive", path: "dieId" })
    // A red card sent it to repair: no new order until it is released
    if (die.inRepair) return fail({ status: 409, msg: "Die is in repair", path: "dieId" })
    const parts = POSITIONS_BY_KIND[die.kind].map((position) =>
        (die.partNumbers ?? []).find((part) => part.position === position && part.isActive)
    )
    if (parts.some((part) => !part)) {
        return fail({ status: 400, msg: "Die is missing part numbers", path: "dieId" })
    }

    const press = await Press.findByPk(input.pressId, { transaction })
    if (!press) return fail({ status: 400, msg: "Press does not exist", path: "pressId" })
    if (!press.isActive) return fail({ status: 400, msg: "Press is inactive", path: "pressId" })
    if (!(await die.$has("presses", press, { transaction }))) {
        return fail({ status: 400, msg: "The die does not run on that press", path: "pressId" })
    }

    // Locked until the transaction ends, so two orders cannot take the same coil at once.
    // Without its material: a lock cannot go through the join
    const coil = await SteelCoil.findOne({
        where: { folio: input.coilFolio },
        transaction,
        lock: transaction ? Transaction.LOCK.UPDATE : undefined
    })
    if (!coil) return fail({ status: 400, msg: "Coil does not exist", path: "coilFolio" })
    await coil.reload({ include: [materialInclude], transaction })
    const usage = await coilForOrder(coil, die.id, transaction)
    if (usage.problem) return fail({ status: 409, path: "coilFolio", ...usage.problem })

    // The goal goes in an integer column. Only a coil with impossible measures gets there:
    // 50 t in strokes of 10 × 0.1 × 10 mm on a C4 die
    const goal = goalPieces(usage.strokes, die.piecesPerStroke, coil.scrapPercent)
    if (goal > MAX_INT) {
        return fail({
            status: 400,
            msg: "The coil gives more pieces than an order can record",
            path: "coilFolio"
        })
    }

    const orderDate = plantDay(new Date())
    return {
        error: null,
        plan: {
            orderDate,
            lot: lot(orderDate, press.number, input.shift, coil.folio),
            shift: input.shift,
            coilSequence: usage.coilSequence,
            subfolio: `${coil.folio}.${usage.coilSequence}`,
            startWeightKg: usage.startWeightKg,
            grossWeightKg: coil.grossWeightKg,
            scrapPercent: coil.scrapPercent,
            strokes: usage.strokes,
            coil,
            die,
            press,
            parts: parts.map((part) => ({
                partNumberId: part!.id,
                partNumber: { id: part!.id, code: part!.code, name: part!.name },
                position: part!.position!,
                piecesPerStroke: die.piecesPerStroke,
                goalPieces: goal
            }))
        }
    }
}

import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, Sequelize, WhereOptions } from "sequelize"
import db from "../config/db"
import SteelCoil, { materialInclude } from "../models/SteelCoil.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import { orderIncludes } from "../models/includes"
import { coilForOrder, PlanError, planOrder } from "./orderPlan"
import { likeContains, likeStartsWith } from "./search"

const errorResponse = ({ status, ...error }: PlanError) => ({ status, body: { errors: [error] } })

export const getOrders: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, status, search, pressId, dateFrom, dateTo } = matchedData(req)
    const offset = (page - 1) * limit

    const conditions: WhereOptions<ProductionOrder>[] = []
    // An inactive order was created by mistake: it only shows when asked for
    conditions.push({ status: status ?? { [Op.ne]: "inactive" } })
    if (pressId) conditions.push({ pressId })
    // The plant days the orders were created on, both included
    if (dateFrom) conditions.push({ orderDate: { [Op.gte]: dateFrom } })
    if (dateTo) conditions.push({ orderDate: { [Op.lte]: dateTo } })
    // A search matches the order number, the lot or the coil's folio
    if (search) {
        const pattern = { [Op.iLike]: likeContains(search) }
        const asText = (column: string) => Sequelize.cast(Sequelize.col(column), "TEXT")
        conditions.push({
            [Op.or]: [
                Sequelize.where(asText("ProductionOrder.number"), pattern),
                { lot: pattern },
                Sequelize.where(asText("coil.folio"), pattern)
            ]
        })
    }

    const { count, rows } = await ProductionOrder.findAndCountAll({
        where: { [Op.and]: conditions },
        include: orderIncludes,
        order: [["number", "DESC"]],
        distinct: true,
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

export const getOrderById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: req.order })
}

// Whether a coil can go in a new order, and with what: for the folio typed in the form.
// With a die, a coil that ran on another die cannot
export const getCoilForOrder: RequestHandler<{ folio: string }> = async (req, res) => {
    const { folio, dieId } = matchedData(req)
    const coil = await SteelCoil.findOne({ where: { folio }, include: [materialInclude] })
    if (!coil) {
        return res.status(404).json({ errors: [{ msg: "Coil not found" }] })
    }
    const usage = await coilForOrder(coil, dieId)
    res.json({
        data: {
            coil,
            usable: usage.problem === null,
            problem: usage.problem,
            coilSequence: usage.coilSequence,
            subfolio: `${coil.folio}.${usage.coilSequence}`,
            startWeightKg: usage.startWeightKg,
            strokes: usage.strokes
        }
    })
}

// How many coils the folio field suggests at once
const COIL_OPTIONS_LIMIT = 10

// The coils the folio field suggests while it is typed: only those that can go in a new
// order, available or partial. The search matches the start of the folio, or part of the
// material's code. With a die, a coil that ran on another die does not show. Without a
// search, the newest folios first
export const getCoilOptions: RequestHandler = async (req, res) => {
    const { search, dieId } = matchedData(req)

    const conditions: WhereOptions<SteelCoil>[] = [{ status: ["available", "partial"] }]
    // The same rule as coilForOrder: out only if an order that counts used another die.
    // dieId is a whole number, checked by its validator
    if (dieId) {
        conditions.push(
            Sequelize.literal(
                `NOT EXISTS (SELECT 1 FROM "production_orders" AS "order" WHERE "order"."coilId" = "SteelCoil"."id" AND "order"."status" <> 'inactive' AND "order"."dieId" <> ${Number(dieId)})`
            )
        )
    }
    if (search) {
        conditions.push({
            [Op.or]: [
                Sequelize.where(Sequelize.cast(Sequelize.col("SteelCoil.folio"), "TEXT"), {
                    [Op.like]: likeStartsWith(search)
                }),
                Sequelize.where(Sequelize.col("material.code"), {
                    [Op.iLike]: likeContains(search)
                })
            ]
        })
    }

    const coils = await SteelCoil.findAll({
        attributes: ["id", "folio", "status", "weightKg"],
        where: { [Op.and]: conditions },
        include: [{ ...materialInclude, attributes: ["id", "code"] }],
        order: [["folio", search ? "ASC" : "DESC"]],
        limit: COIL_OPTIONS_LIMIT
    })
    // The weight a new order would start with, as coilForOrder gives it
    res.json({
        data: coils.map((coil) => ({
            id: coil.id,
            folio: coil.folio,
            status: coil.status,
            startWeightKg: coil.weightKg,
            material: { id: coil.material!.id, code: coil.material!.code }
        }))
    })
}

// The part of a plan the API shows: summaries of the die, press and coil
function planBody(plan: NonNullable<Awaited<ReturnType<typeof planOrder>>["plan"]>) {
    const { coil, die, press, ...rest } = plan
    return {
        ...rest,
        coil: { id: coil.id, folio: coil.folio, status: coil.status, material: coil.material },
        die: { id: die.id, name: die.name, kind: die.kind, piecesPerStroke: die.piecesPerStroke },
        press: { id: press.id, number: press.number }
    }
}

// What the order would be, without creating it: the lot, the strokes and the goals, so the
// form can show them before saving
export const previewOrder: RequestHandler = async (req, res) => {
    const { dieId, pressId, shift, coilFolio } = matchedData(req)
    const { error, plan } = await planOrder({ dieId, pressId, shift, coilFolio })
    if (error) {
        const { status, body } = errorResponse(error)
        return res.status(status).json(body)
    }
    res.json({ data: planBody(plan!) })
}

// Creates the order and puts its coil in process, in one transaction
export const createOrder: RequestHandler = async (req, res) => {
    const { number, dieId, pressId, shift, coilFolio } = matchedData(req)

    const result = await db.transaction(async (transaction) => {
        const { error, plan } = await planOrder({ dieId, pressId, shift, coilFolio }, transaction)
        if (error) return { error, order: null }

        const order = await ProductionOrder.create(
            {
                number,
                coilId: plan!.coil.id,
                coilSequence: plan!.coilSequence,
                dieId,
                pressId,
                shift,
                orderDate: plan!.orderDate,
                lot: plan!.lot,
                startWeightKg: plan!.startWeightKg,
                grossWeightKg: plan!.grossWeightKg,
                scrapPercent: plan!.scrapPercent,
                strokes: plan!.strokes,
                status: "open"
            },
            { transaction }
        )
        await ProductionOrderPart.bulkCreate(
            plan!.parts.map((part) => ({
                orderId: order.id,
                partNumberId: part.partNumberId,
                position: part.position,
                piecesPerStroke: part.piecesPerStroke,
                goalPieces: part.goalPieces
            })),
            { transaction }
        )
        await plan!.coil.update({ status: "in_process" }, { transaction })
        return { error: null, order }
    })

    if (result.error) {
        const { status, body } = errorResponse(result.error)
        return res.status(status).json(body)
    }
    await result.order!.reload({ include: orderIncludes })
    res.status(201).json({ data: result.order })
}

// An open order created by mistake. Its coil goes back to how it was before the order:
// partial if an earlier order used it, available if not. A closed order stays: its pieces
// were made
export const deactivateOrder: RequestHandler<{ id: string }> = async (req, res) => {
    const order = req.order!
    if (order.status === "inactive") {
        return res.status(409).json({ errors: [{ msg: "Order is already inactive" }] })
    }
    if (order.status === "closed") {
        return res.status(409).json({ errors: [{ msg: "A closed order cannot be deactivated" }] })
    }
    const { reason } = matchedData(req)

    await db.transaction(async (transaction) => {
        await order.update({ status: "inactive", inactiveReason: reason }, { transaction })
        const earlier = await ProductionOrder.count({
            where: { coilId: order.coilId, status: "closed" },
            transaction
        })
        await SteelCoil.update(
            { status: earlier > 0 ? "partial" : "available" },
            { where: { id: order.coilId }, transaction }
        )
    })
    await order.reload({ include: orderIncludes })
    res.json({ data: order })
}

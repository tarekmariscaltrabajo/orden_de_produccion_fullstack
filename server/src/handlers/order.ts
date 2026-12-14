import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, OrderItem, Sequelize, Transaction, WhereOptions } from "sequelize"
import db from "../config/db"
import SteelCoil, { materialInclude } from "../models/SteelCoil.model"
import Press from "../models/Press.model"
import Die from "../models/Die.model"
import Material from "../models/Material.model"
import ProductionOrder, { ORDER_STATUSES } from "../models/ProductionOrder.model"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import Role, { can } from "../models/Role.model"
import User from "../models/User.model"
import { orderDetailIncludes, orderIncludes } from "../models/includes"
import { coilForOrder, PlanError, planOrder, startWeightOf } from "../domain/orderPlan"
import { lockedStatus } from "../domain/orderLock"
import { enterProduction } from "../domain/stock"
import { peopleOf, recordChange } from "../domain/changeLog"
import { checkCredentials } from "../domain/signIn"
import { likeContains, likeStartsWith } from "../domain/search"
import { column, rank, sortOrder, SortColumns, text } from "../domain/sort"
import { findPage } from "../domain/pagination"

const errorResponse = ({ status, ...error }: PlanError) => ({ status, body: { errors: [error] } })

// The columns the list can be sorted by. The coil goes by its subfolio, the press by number
// and then shift, the goal by the pieces of all its part numbers, the status in its own order
export const orderSorts: SortColumns = {
    number: [column("ProductionOrder.number")],
    date: [column("ProductionOrder.orderDate")],
    lot: [column("ProductionOrder.lot")],
    coil: [column("coil.folio"), column("ProductionOrder.coilSequence")],
    die: [text("die.name")],
    press: [column("press.number"), column("ProductionOrder.shift")],
    goal: [
        Sequelize.literal(
            `(SELECT SUM(op."goalPieces") FROM "production_order_parts" op WHERE op."orderId" = "ProductionOrder"."id")`
        )
    ],
    status: [rank("ProductionOrder.status", ORDER_STATUSES)]
}

export const getOrders: RequestHandler = async (req, res) => {
    const {
        page = 1,
        limit = 20,
        status,
        search,
        pressId,
        dateFrom,
        dateTo,
        sort,
        direction
    } = matchedData(req)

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

    const { rows, meta } = await findPage(page, limit, (window) =>
        ProductionOrder.findAndCountAll({
            where: { [Op.and]: conditions },
            include: orderIncludes,
            order: sortOrder(orderSorts, [["number", "DESC"]], sort, direction),
            distinct: true,
            ...window
        })
    )
    res.json({
        data: rows,
        meta
    })
}

export const getOrderById: RequestHandler<{ id: string }> = async (req, res) => {
    const order = req.order!
    const people = await peopleOf("order", order.id, {
        createdBy: "created",
        closedBy: "closed",
        deactivatedBy: "deactivated",
        lastHourBy: "hour_captured"
    })
    res.json({ data: { ...order.toJSON(), people } })
}

// Whether a coil can go in a new order, and with what: for the folio typed in the form.
// With a die, a coil that ran on another die cannot, and one of another material than the
// die's says so: the order will need who authorized it
export const getCoilForOrder: RequestHandler<{ folio: string }> = async (req, res) => {
    const { folio, dieId } = matchedData(req)
    const coil = await SteelCoil.findOne({ where: { folio }, include: [materialInclude] })
    if (!coil) {
        return res.status(404).json({ errors: [{ msg: "Coil not found" }] })
    }
    // A die that does not exist checks nothing, as when none is picked
    const die = dieId
        ? await Die.findByPk(dieId, {
              attributes: ["id", "materialId"],
              include: [{ model: Material, attributes: ["id", "code"] }]
          })
        : null
    const usage = await coilForOrder(coil, die ?? undefined)
    res.json({
        data: {
            coil,
            usable: usage.problem === null,
            problem: usage.problem,
            otherMaterial: usage.otherMaterial,
            coilSequence: usage.coilSequence,
            subfolio: `${coil.folio}.${usage.coilSequence}`,
            startWeightKg: usage.startWeightKg,
            strokes: usage.strokes
        }
    })
}

// The order that has a number, if any, for the form to say so while the number is typed.
// A deactivated order counts too: its number stays with it. Free is not an error: 200 with
// no order
export const getOrderByNumber: RequestHandler<{ number: string }> = async (req, res) => {
    const { number } = matchedData(req)
    const order = await ProductionOrder.findOne({
        where: { number },
        attributes: ["id", "number", "status", "coilSequence"],
        include: [
            { model: SteelCoil, attributes: ["id", "folio"] },
            { model: Press, attributes: ["id", "number"] }
        ]
    })
    res.json({
        data: {
            number,
            order: order
                ? {
                      id: order.id,
                      number: order.number,
                      status: order.status,
                      subfolio: order.subfolio,
                      pressNumber: order.press!.number
                  }
                : null
        }
    })
}

// How many coils the folio field suggests at once
const COIL_OPTIONS_LIMIT = 10

// The coils the folio field suggests while it is typed: only those that can go in a new
// order, available or partial. The search matches the start of the folio, or part of the
// material's code. With a die, a coil that ran on another die does not show, and those of
// the die's material come first: one of another material needs an authorization, so it says
// so. Without a search, the newest folios first
export const getCoilOptions: RequestHandler = async (req, res) => {
    const { search, dieId } = matchedData(req)
    const die = dieId ? await Die.findByPk(dieId, { attributes: ["id", "materialId"] }) : null
    const dieMaterialId = die?.materialId ?? null
    // A partial coil here already ran on this die: its material was fine, or authorized then
    const isOtherMaterial = (coil: SteelCoil) =>
        dieMaterialId !== null && coil.materialId !== dieMaterialId && coil.status !== "partial"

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
        attributes: ["id", "folio", "status", "weightKg", "materialId"],
        where: { [Op.and]: conditions },
        include: [{ ...materialInclude, attributes: ["id", "code"] }],
        order: [
            ...(dieMaterialId !== null
                ? [
                      [
                          Sequelize.literal(
                              `CASE WHEN "SteelCoil"."materialId" = ${Number(dieMaterialId)} OR "SteelCoil"."status" = 'partial' THEN 0 ELSE 1 END`
                          ),
                          "ASC"
                      ] as OrderItem
                  ]
                : []),
            ["folio", search ? "ASC" : "DESC"]
        ],
        limit: COIL_OPTIONS_LIMIT
    })
    // The weight a new order would start with, as coilForOrder gives it: a partial coil's
    // last order, the one with the highest subfolio, says what it left
    const lastOrders = await ProductionOrder.findAll({
        attributes: ["coilId", "coilSequence", "status", "leftoverKg"],
        where: {
            coilId: coils.filter((coil) => coil.status === "partial").map((coil) => coil.id),
            status: { [Op.ne]: "inactive" }
        },
        order: [["coilSequence", "DESC"]]
    })
    const lastOf = (coilId: number) => lastOrders.find((order) => order.coilId === coilId)
    res.json({
        data: coils.map((coil) => ({
            id: coil.id,
            folio: coil.folio,
            status: coil.status,
            startWeightKg: startWeightOf(coil, lastOf(coil.id)),
            material: { id: coil.material!.id, code: coil.material!.code },
            otherMaterial: isOtherMaterial(coil)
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

type Authorization = {
    otherMaterialReason?: string | null
    authorizerUsername?: string | null
    authorizerSecret?: string | null
}

const badField = (path: string, msg: string) => ({
    status: 400,
    body: { errors: [{ msg, path }] }
})

// Who lets a coil of another material run: the person who creates the order, if their role can,
// or else somebody whose role can, with their username and PIN, without changing who is in.
// Their wrong tries count as at the sign-in. Never a 401: the person who creates it stays in
async function authorizerOf(creator: User, fields: Authorization, transaction: Transaction) {
    const { otherMaterialReason, authorizerUsername, authorizerSecret } = fields
    const isOwn = can(creator.role!, "authorize_material")
    const missing = [
        !otherMaterialReason && {
            msg: "Reason is required for a coil of another material",
            path: "otherMaterialReason"
        },
        !isOwn &&
            !authorizerUsername && {
                msg: "Username of who authorizes is required",
                path: "authorizerUsername"
            },
        !isOwn &&
            !authorizerSecret && {
                msg: "PIN or password of who authorizes is required",
                path: "authorizerSecret"
            }
    ].filter(Boolean)
    if (missing.length > 0) return { status: 400, body: { errors: missing } }
    if (isOwn) return { authorizer: creator }

    const checked = await checkCredentials(authorizerUsername!, authorizerSecret!, transaction)
    if ("status" in checked) {
        const { status, msg, ...wait } = checked
        const errors = [{ msg, path: "authorizerSecret" }]
        return { status: status === 401 ? 400 : status, body: { errors, ...wait } }
    }
    const authorizer = checked.user
    if (authorizer.mustChangeSecret) {
        return badField("authorizerSecret", "They must choose their own PIN or password first")
    }
    const role = await Role.findByPk(authorizer.roleId, { transaction, rejectOnEmpty: true })
    if (!can(role, "authorize_material")) {
        return badField("authorizerUsername", "Their role cannot authorize another material")
    }
    return { authorizer }
}

// Creates the order and puts its coil in process, in one transaction. A coil of another
// material than the die's needs who authorizes it and why; with the die's material, both
// are left out even if sent
export const createOrder: RequestHandler = async (req, res) => {
    const { number, dieId, pressId, shift, coilFolio } = matchedData(req)
    const authorization = matchedData(req) as Authorization

    const result = await db.transaction(async (transaction) => {
        const { error, plan } = await planOrder({ dieId, pressId, shift, coilFolio }, transaction)
        if (error) return { error, order: null }
        const answer = plan!.otherMaterial
            ? await authorizerOf(req.user!, authorization, transaction)
            : { authorizer: null }
        if ("status" in answer) return { error: null, refused: answer, order: null }
        const { authorizer } = answer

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
                status: "open",
                otherMaterialAuthorizedBy: authorizer?.name ?? null,
                otherMaterialReason: authorizer ? authorization.otherMaterialReason : null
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
        await recordChange(
            req,
            {
                entity: "order",
                entityId: order.id,
                label: order.number,
                action: "created",
                after: {
                    coil: plan!.subfolio,
                    die: plan!.die.name,
                    press: plan!.press.number,
                    shift: order.shift,
                    lot: order.lot,
                    otherMaterialAuthorizedBy: order.otherMaterialAuthorizedBy,
                    otherMaterialReason: order.otherMaterialReason
                }
            },
            transaction
        )
        // Theirs, not of who created the order: it is what each one did
        if (authorizer) {
            await recordChange(
                req,
                {
                    entity: "order",
                    entityId: order.id,
                    label: order.number,
                    action: "material_authorized",
                    after: { coil: plan!.subfolio, reason: order.otherMaterialReason },
                    userId: authorizer.id
                },
                transaction
            )
        }
        return { error: null, order }
    })

    if (result.error) {
        const { status, body } = errorResponse(result.error)
        return res.status(status).json(body)
    }
    if ("refused" in result && result.refused) {
        return res.status(result.refused.status!).json(result.refused.body)
    }
    await result.order!.reload({ include: orderIncludes })
    res.status(201).json({ data: result.order })
}

// The weights of a closing against the steel the order started with, or the first one wrong
function closingWeightError(start: number, tips: number | null, leftover: number | null) {
    if (tips !== null && tips >= start) {
        return { msg: "Tips and tails must be less than the start weight", path: "tipsAndTailsKg" }
    }
    if (leftover !== null && leftover >= start) {
        return { msg: "Leftover must be less than the start weight", path: "leftoverKg" }
    }
    if (tips !== null && leftover !== null && tips + leftover > start) {
        return {
            msg: "Tips and tails and leftover cannot weigh more than the start weight",
            path: "leftoverKg"
        }
    }
    return null
}

// Closes an open order with at least one hour. Its hours stay fixed, and its coil is consumed
// if the steel ran out, or partial if not: then the coil's next order starts with the leftover
export const closeOrder: RequestHandler<{ id: string }> = async (req, res) => {
    const order = req.order!
    const { steelFinished } = matchedData(req) as { steelFinished: boolean }
    const tips: number | null = req.body.tipsAndTailsKg ?? null
    const leftover: number | null = steelFinished ? null : req.body.leftoverKg

    const weightError = closingWeightError(order.startWeightKg, tips, leftover)
    if (weightError) {
        return res.status(400).json({ errors: [weightError] })
    }

    const conflict = await db.transaction(async (transaction) => {
        // Again under the order's lock: a deactivation or an hour may have come meanwhile
        if ((await lockedStatus(order.id, transaction)) !== "open") {
            return "Only an open order can be closed"
        }
        const hours = await ProductionOrderHour.count({ where: { orderId: order.id }, transaction })
        if (hours === 0) return "An order needs at least one hour to close"

        const closedAt = new Date()
        await order.update(
            {
                status: "closed",
                tipsAndTailsKg: tips,
                steelFinished,
                leftoverKg: leftover,
                closedAt
            },
            { transaction }
        )
        await enterProduction(order.id, closedAt, transaction)
        await SteelCoil.update(
            { status: steelFinished ? "consumed" : "partial" },
            { where: { id: order.coilId }, transaction }
        )
        await recordChange(
            req,
            {
                entity: "order",
                entityId: order.id,
                label: order.number,
                action: "closed",
                after: { tipsAndTailsKg: tips, steelFinished, leftoverKg: leftover }
            },
            transaction
        )
        return null
    })

    if (conflict) {
        return res.status(409).json({ errors: [{ msg: conflict }] })
    }
    await order.reload({ include: orderDetailIncludes })
    res.json({ data: order })
}

// An open order created by mistake. Its coil goes back to how it was before the order:
// partial if an earlier order used it, available if not. A closed order stays: its pieces
// were made
const deactivateConflicts: Partial<Record<ProductionOrder["status"], string>> = {
    inactive: "Order is already inactive",
    closed: "A closed order cannot be deactivated"
}

export const deactivateOrder: RequestHandler<{ id: string }> = async (req, res) => {
    const order = req.order!
    const { reason } = matchedData(req)

    // Checked under the order's lock: a closing may come at the same time
    const conflict = await db.transaction(async (transaction) => {
        const status = await lockedStatus(order.id, transaction)
        if (deactivateConflicts[status]) return deactivateConflicts[status]
        await order.update({ status: "inactive", inactiveReason: reason }, { transaction })
        const earlier = await ProductionOrder.count({
            where: { coilId: order.coilId, status: "closed" },
            transaction
        })
        await SteelCoil.update(
            { status: earlier > 0 ? "partial" : "available" },
            { where: { id: order.coilId }, transaction }
        )
        await recordChange(
            req,
            {
                entity: "order",
                entityId: order.id,
                label: order.number,
                action: "deactivated",
                after: { reason }
            },
            transaction
        )
        return null
    })
    if (conflict) {
        return res.status(409).json({ errors: [{ msg: conflict }] })
    }
    await order.reload({ include: orderIncludes })
    res.json({ data: order })
}

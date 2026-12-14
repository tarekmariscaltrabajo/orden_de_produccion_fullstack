import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, Sequelize, Transaction, WhereOptions } from "sequelize"
import db from "../config/db"
import Material from "../models/Material.model"
import Supplier from "../models/Supplier.model"
import SteelCoil, {
    COIL_STATUSES,
    grossWeight,
    materialInclude,
    supplierInclude
} from "../models/SteelCoil.model"
import { PLANT_TIME_ZONE } from "../config/plant"
import { peopleOf, recordChange } from "../domain/changeLog"
import { likeContains } from "../domain/search"
import ProductionOrder from "../models/ProductionOrder.model"
import Press from "../models/Press.model"
import { startWeightOf } from "../domain/orderPlan"
import { historyOf } from "../domain/coilHistory"
import { column, groupFirst, rank, sortOrder, SortColumns, text } from "../domain/sort"
import { findPage } from "../domain/pagination"

// A coil can only be registered, or moved, to a material that exists and is active
async function materialError(materialId: number) {
    const material = await Material.findByPk(materialId)
    if (!material) return "Material does not exist"
    if (!material.isActive) return "Material is inactive"
    return null
}

// The same for its supplier. None is fine: it is optional while the coils of before get theirs
async function supplierError(supplierId: number | null | undefined) {
    if (!supplierId) return null
    const supplier = await Supplier.findByPk(supplierId)
    if (!supplier) return "Supplier does not exist"
    if (!supplier.isActive) return "Supplier is inactive"
    return null
}

// The steel a coil has for its next order. Unknown while an order has it on a press: its
// leftover is weighed when it closes. Nothing for a consumed coil, and no figure for an
// inactive one, which cannot go in an order
function availableKg(
    coil: SteelCoil,
    last: ProductionOrder | undefined,
    open: ProductionOrder | undefined
) {
    if (coil.status === "inactive" || open) return null
    if (coil.status === "consumed") return 0
    return startWeightOf(coil, last)
}

// What the orders made of some coils say about each one: how many used it, the open one, if
// any, with its press, and the steel it has left. A deactivated order was a mistake: it does
// not count
async function usageOf(coils: SteelCoil[]) {
    const orders = await ProductionOrder.findAll({
        attributes: ["id", "number", "coilId", "coilSequence", "status", "leftoverKg"],
        where: { coilId: coils.map((coil) => coil.id), status: { [Op.ne]: "inactive" } },
        include: [{ model: Press, attributes: ["id", "number"] }],
        order: [["coilSequence", "DESC"]]
    })
    return (coil: SteelCoil) => {
        const own = orders.filter((order) => order.coilId === coil.id)
        const open = own.find((order) => order.status === "open")
        return {
            availableKg: availableKg(coil, own[0], open),
            orderCount: own.length,
            openOrder: open
                ? { id: open.id, number: open.number, pressNumber: open.press!.number }
                : null
        }
    }
}

// The day the coil was registered, in the plant's time zone
const registeredDay = Sequelize.cast(
    Sequelize.fn("timezone", PLANT_TIME_ZONE, Sequelize.col("SteelCoil.createdAt")),
    "DATE"
)

// The orders that used a coil: all but the deactivated ones, which were a mistake
const ordersOfCoil = `FROM "production_orders" o WHERE o."coilId" = "SteelCoil"."id" AND o."status" <> 'inactive'`

// Whether a coil is on a press now: an open order has it
const onPress = `EXISTS (SELECT 1 ${ordersOfCoil} AND o."status" = 'open')`

// The columns the list can be sorted by. Available follows availableKg, in three groups
// whichever way it goes: first the coils on a press, whose steel is known only when their
// order closes; then the ones with a figure, 0 when consumed, else the leftover of their last
// order or their whole weight; and last the inactive ones, which no order can take
export const coilSorts: SortColumns = {
    folio: [column("SteelCoil.folio")],
    material: [text("material.code")],
    supplier: [text("supplier.name")],
    invoice: [text("SteelCoil.invoice")],
    coilNumber: [text("SteelCoil.coilNumber")],
    weight: [column("SteelCoil.weightKg")],
    available: [
        groupFirst(
            Sequelize.literal(
                `(CASE WHEN "SteelCoil"."status" = 'inactive' THEN 2 WHEN ${onPress} THEN 0 ELSE 1 END)`
            )
        ),
        Sequelize.literal(
            `(CASE WHEN "SteelCoil"."status" = 'inactive' OR ${onPress} THEN NULL WHEN "SteelCoil"."status" = 'consumed' THEN 0 ELSE COALESCE((SELECT o."leftoverKg" ${ordersOfCoil} ORDER BY o."coilSequence" DESC LIMIT 1), "SteelCoil"."weightKg") END)`
        )
    ],
    grossWeight: [column("SteelCoil.grossWeightKg")],
    orders: [Sequelize.literal(`(SELECT COUNT(*) ${ordersOfCoil})`)],
    status: [rank("SteelCoil.status", COIL_STATUSES)]
}

export const getCoils: RequestHandler = async (req, res) => {
    const {
        page = 1,
        limit = 20,
        status,
        materialId,
        supplierId,
        search,
        registeredFrom,
        registeredTo,
        sort,
        direction
    } = matchedData(req)

    const conditions: WhereOptions<SteelCoil>[] = []
    if (status) conditions.push({ status })
    if (materialId) conditions.push({ materialId })
    if (supplierId) conditions.push({ supplierId })
    if (search) {
        const pattern = likeContains(search)
        conditions.push({
            [Op.or]: [
                Sequelize.where(Sequelize.cast(Sequelize.col("SteelCoil.folio"), "TEXT"), {
                    [Op.iLike]: pattern
                }),
                { invoice: { [Op.iLike]: pattern } },
                { coilNumber: { [Op.iLike]: pattern } }
            ]
        })
    }
    // Both days count: from the start of registeredFrom to the end of registeredTo
    if (registeredFrom) conditions.push(Sequelize.where(registeredDay, Op.gte, registeredFrom))
    if (registeredTo) conditions.push(Sequelize.where(registeredDay, Op.lte, registeredTo))

    const { rows, meta } = await findPage(page, limit, (window) =>
        SteelCoil.findAndCountAll({
            where: { [Op.and]: conditions },
            include: [materialInclude, supplierInclude],
            order: sortOrder(coilSorts, [["folio", "DESC"]], sort, direction),
            ...window
        })
    )
    const usage = await usageOf(rows)
    res.json({
        data: rows.map((coil) => ({ ...coil.toJSON(), ...usage(coil) })),
        meta
    })
}

// The coil with what its orders say, as the list has it, plus its consumptions, its next
// order and its log
export const getCoilById: RequestHandler<{ id: string }> = async (req, res) => {
    const coil = req.coil!
    const [usage, history, people] = await Promise.all([
        usageOf([coil]),
        historyOf(coil),
        peopleOf("coil", coil.id, {
            createdBy: "created",
            editedBy: "edited",
            deactivatedBy: "deactivated"
        })
    ])
    res.json({ data: { ...coil.toJSON(), ...usage(coil), ...history, people } })
}

// The data of its label, with its material and supplier already loaded. Its status changes apart
const snapshot = (coil: SteelCoil) => ({
    folio: coil.folio,
    material: coil.material!.code,
    supplier: coil.supplier?.name,
    invoice: coil.invoice,
    coilNumber: coil.coilNumber,
    weightKg: coil.weightKg,
    widthMm: coil.widthMm,
    thicknessMm: coil.thicknessMm,
    feedMm: coil.feedMm,
    scrapPercent: coil.scrapPercent,
    notes: coil.notes
})

export const createCoil: RequestHandler = async (req, res) => {
    const data = matchedData(req)
    const error = await materialError(data.materialId)
    if (error) {
        return res.status(400).json({ errors: [{ msg: error, path: "materialId" }] })
    }
    const supplierProblem = await supplierError(data.supplierId)
    if (supplierProblem) {
        return res.status(400).json({ errors: [{ msg: supplierProblem, path: "supplierId" }] })
    }

    const coil = await db.transaction(async (transaction) => {
        const created = await SteelCoil.create(
            {
                folio: data.folio,
                materialId: data.materialId,
                supplierId: data.supplierId ?? null,
                invoice: data.invoice,
                coilNumber: data.coilNumber,
                weightKg: data.weightKg,
                widthMm: data.widthMm,
                thicknessMm: data.thicknessMm,
                feedMm: data.feedMm,
                grossWeightKg: grossWeight(data.widthMm, data.thicknessMm, data.feedMm),
                scrapPercent: data.scrapPercent ?? 2,
                notes: data.notes || null,
                status: "available"
            },
            { transaction }
        )
        await created.reload({ include: [materialInclude, supplierInclude], transaction })
        await recordChange(
            req,
            {
                entity: "coil",
                entityId: created.id,
                label: created.folio,
                action: "created",
                after: snapshot(created)
            },
            transaction
        )
        return created
    })
    res.status(201).json({ data: coil })
}

// The open and closed orders that used a coil. A deactivated one used no steel: it does not count
function usedOrders(coilId: number, transaction?: Transaction) {
    return ProductionOrder.count({
        where: { coilId, status: { [Op.ne]: "inactive" } },
        transaction
    })
}

// What a coil keeps once an order used it: its orders copied its weight and gross weight, took
// its scrap for their goal, and their lot carries its folio. The feed never changes at all
const LOCKED_FIELDS = [
    "folio",
    "materialId",
    "weightKg",
    "widthMm",
    "thicknessMm",
    "scrapPercent"
] as const

type UpdateResult =
    { coil: SteelCoil } | { status: 400 | 409; errors: { msg: string; path: string }[] }

// Corrects the data from the label. The feed never changes, and neither does the status
export const updateCoil: RequestHandler<{ id: string }> = async (req, res) => {
    const data = matchedData(req)

    const result = await db.transaction(async (transaction): Promise<UpdateResult> => {
        // Locked as an order locks it when it takes the coil, so neither changes under the other
        const coil = (await SteelCoil.findByPk(req.coil!.id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        }))!
        if ((await usedOrders(coil.id, transaction)) > 0) {
            const changed = LOCKED_FIELDS.filter((field) => data[field] !== coil[field])
            if (changed.length > 0) {
                return {
                    status: 409,
                    errors: changed.map((path) => ({
                        msg: "Cannot change once the coil has orders",
                        path
                    }))
                }
            }
        }
        if (data.materialId !== coil.materialId) {
            const error = await materialError(data.materialId)
            if (error) return { status: 400, errors: [{ msg: error, path: "materialId" }] }
        }
        // Not locked by its orders: no calculation depends on it. Only a new one is checked, so
        // a coil keeps a supplier deactivated since
        const supplierId = data.supplierId ?? null
        if (supplierId !== coil.supplierId) {
            const error = await supplierError(supplierId)
            if (error) return { status: 400, errors: [{ msg: error, path: "supplierId" }] }
        }

        await coil.reload({ include: [materialInclude, supplierInclude], transaction })
        const before = snapshot(coil)
        await coil.update(
            {
                folio: data.folio,
                materialId: data.materialId,
                supplierId,
                invoice: data.invoice,
                coilNumber: data.coilNumber,
                weightKg: data.weightKg,
                widthMm: data.widthMm,
                thicknessMm: data.thicknessMm,
                grossWeightKg: grossWeight(data.widthMm, data.thicknessMm, coil.feedMm),
                scrapPercent: data.scrapPercent,
                notes: data.notes || null
            },
            { transaction }
        )
        await coil.reload({ include: [materialInclude, supplierInclude], transaction })
        await recordChange(
            req,
            {
                entity: "coil",
                entityId: coil.id,
                label: coil.folio,
                action: "edited",
                before,
                after: snapshot(coil)
            },
            transaction
        )
        return { coil }
    })

    if ("errors" in result) {
        return res.status(result.status).json({ errors: result.errors })
    }
    res.json({ data: result.coil })
}

// Only a coil nobody is using can be taken out: one in process belongs to an open order,
// and a consumed one has no steel left
const deactivateBlocked: Partial<Record<SteelCoil["status"], string>> = {
    in_process: "A coil in process cannot be deactivated",
    consumed: "A consumed coil cannot be deactivated",
    inactive: "Coil is already inactive"
}

// Brings the coil as it is now and locks it, as an order does when it takes it: one may have
// taken it, or left it, since the request came in
const lockCoil = (coil: SteelCoil, transaction: Transaction) =>
    coil.reload({
        include: [materialInclude, supplierInclude],
        transaction,
        lock: { level: transaction.LOCK.UPDATE, of: SteelCoil }
    })

export const deactivateCoil: RequestHandler<{ id: string }> = async (req, res) => {
    const coil = req.coil!
    const { reason } = matchedData(req)
    const blocked = await db.transaction(async (transaction) => {
        await lockCoil(coil, transaction)
        const blocked = deactivateBlocked[coil.status]
        if (blocked) return blocked
        const before = { status: coil.status }
        await coil.update({ status: "inactive", inactiveReason: reason }, { transaction })
        await recordChange(
            req,
            {
                entity: "coil",
                entityId: coil.id,
                label: coil.folio,
                action: "deactivated",
                before,
                after: { status: coil.status, reason }
            },
            transaction
        )
    })
    if (blocked) {
        return res.status(409).json({ errors: [{ msg: blocked }] })
    }
    res.json({ data: coil })
}

// Back to available. Once there are orders, a coil that had steel taken out will have to
// go back to partial instead
export const reactivateCoil: RequestHandler<{ id: string }> = async (req, res) => {
    const coil = req.coil!
    const reactivated = await db.transaction(async (transaction) => {
        await lockCoil(coil, transaction)
        if (coil.status !== "inactive") return false
        // Back to how its orders left it: partial if a closed one took steel from it
        const closed = await ProductionOrder.count({
            where: { coilId: coil.id, status: "closed" },
            transaction
        })
        await coil.update(
            { status: closed > 0 ? "partial" : "available", inactiveReason: null },
            { transaction }
        )
        await recordChange(
            req,
            {
                entity: "coil",
                entityId: coil.id,
                label: coil.folio,
                action: "reactivated",
                before: { status: "inactive" },
                after: { status: coil.status }
            },
            transaction
        )
        return true
    })
    if (!reactivated) {
        return res.status(409).json({ errors: [{ msg: "Coil is not inactive" }] })
    }
    res.json({ data: coil })
}

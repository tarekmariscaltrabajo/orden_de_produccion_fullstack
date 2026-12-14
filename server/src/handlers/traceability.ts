import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal, Op, QueryTypes, Sequelize, WhereOptions } from "sequelize"
import db from "../config/db"
import Supplier from "../models/Supplier.model"
import { likeContains, likeStartsWith } from "../domain/search"
import PartNumber from "../models/PartNumber.model"
import Press from "../models/Press.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import SteelCoil, { materialInclude, supplierInclude } from "../models/SteelCoil.model"
import Die from "../models/Die.model"
import { findPage } from "../domain/pagination"
import { apiError } from "../domain/errors"

// Traceability only reads: from the steel to the finished product, backwards or forwards.
// The chain: supplier and invoice → coil → subfolio → order → lot → part numbers that entered
// the stock. It ends there until an exit keeps the lots it took out

const MAX_INT = 2147483647

const sameText = (column: string, value: string) =>
    Sequelize.where(Sequelize.fn("lower", Sequelize.col(column)), value.toLowerCase())

// What goes along with an order in a chain or a match: its coil, for the subfolio, and press
const orderSummaryIncludes = [
    { model: SteelCoil, attributes: ["id", "folio"] },
    { model: Press, attributes: ["id", "number"] }
]

function orderSummary(order: ProductionOrder) {
    return {
        id: order.id,
        number: order.number,
        subfolio: order.subfolio!,
        lot: order.lot,
        status: order.status,
        pressNumber: order.press!.number
    }
}

// The coils of an invoice: the same text without minding capitals, of the same supplier
function sameInvoice(coil: SteelCoil): WhereOptions<SteelCoil> {
    return {
        [Op.and]: [sameText("invoice", coil.invoice), { supplierId: coil.supplierId ?? null }]
    }
}

// Each number may be several things: a coil's folio and an order's number can be equal. So the
// search gives every match, and the screen goes straight to the chain only when there is one
export const searchTraceability: RequestHandler = async (req, res) => {
    const { q } = matchedData(req) as { q: string }
    const matches: unknown[] = []

    const subfolio = /^(\d+)\.(\d+)$/.exec(q)
    if (subfolio && Number(subfolio[1]) <= MAX_INT && Number(subfolio[2]) <= MAX_INT) {
        const order = await ProductionOrder.findOne({
            where: { coilSequence: Number(subfolio[2]) },
            include: [
                {
                    model: SteelCoil,
                    attributes: ["id", "folio"],
                    where: { folio: Number(subfolio[1]) }
                },
                { model: Press, attributes: ["id", "number"] }
            ]
        })
        if (order) matches.push({ kind: "subfolio", order: orderSummary(order) })
    }

    if (/^\d+$/.test(q)) {
        const number = Number(q)
        if (number <= MAX_INT) {
            const coil = await SteelCoil.findOne({
                where: { folio: number },
                attributes: ["id", "folio", "status"],
                include: [materialInclude]
            })
            if (coil) matches.push({ kind: "coil", coil })
            const order = await ProductionOrder.findOne({
                where: { number },
                include: orderSummaryIncludes
            })
            if (order) matches.push({ kind: "order", order: orderSummary(order) })
        }
        // Two orders of a coil on the same day, press and shift share their lot
        const lotOrders = await ProductionOrder.findAll({
            where: { lot: q },
            include: orderSummaryIncludes,
            order: [["number", "ASC"]]
        })
        for (const order of lotOrders) matches.push({ kind: "lot", order: orderSummary(order) })
    }

    // An invoice is any text on the paper, digits only too
    const invoiceCoils = await SteelCoil.findAll({
        where: sameText("invoice", q),
        attributes: ["id", "invoice", "supplierId"],
        include: [supplierInclude],
        order: [["folio", "ASC"]]
    })
    const invoices = new Map<number | null, SteelCoil[]>()
    for (const coil of invoiceCoils) {
        invoices.set(coil.supplierId, [...(invoices.get(coil.supplierId) ?? []), coil])
    }
    for (const coils of invoices.values()) {
        matches.push({
            kind: "invoice",
            invoice: coils[0].invoice,
            supplier: coils[0].supplier ?? null,
            coilCount: coils.length
        })
    }

    const partNumber = await PartNumber.findOne({
        where: sameText("code", q),
        attributes: ["id", "code", "name", "isActive"]
    })
    if (partNumber) matches.push({ kind: "partNumber", partNumber })

    res.json({ data: matches })
}

// Up to this many suggestions of each kind
const SUGGESTIONS_PER_KIND = 4

const asText = (column: string) => Sequelize.cast(Sequelize.col(column), "TEXT")
const startsWith = (expression: ReturnType<typeof Sequelize.cast>, text: string) =>
    Sequelize.where(expression, { [Op.like]: likeStartsWith(text) })

// What starts like the text while it is typed: a folio, subfolio, order number or lot by their
// start, an invoice or a part number (its code or name) by any part. The shortest first, so
// what matches in full comes before what only starts like it. The same shape as the search
export const suggestTraceability: RequestHandler = async (req, res) => {
    const { q } = matchedData(req) as { q: string }
    const matches: unknown[] = []
    const isNumber = /^\d+$/.test(q)

    if (/^\d+\.\d*$/.test(q)) {
        const orders = await ProductionOrder.findAll({
            where: Sequelize.where(
                Sequelize.fn(
                    "concat",
                    Sequelize.col("coil.folio"),
                    ".",
                    Sequelize.col("ProductionOrder.coilSequence")
                ),
                { [Op.like]: likeStartsWith(q) }
            ),
            include: orderSummaryIncludes,
            order: [
                ["coilSequence", "ASC"],
                ["id", "ASC"]
            ],
            limit: SUGGESTIONS_PER_KIND
        })
        for (const order of orders) matches.push({ kind: "subfolio", order: orderSummary(order) })
    }

    if (isNumber) {
        const coils = await SteelCoil.findAll({
            where: startsWith(asText("SteelCoil.folio"), q),
            attributes: ["id", "folio", "status"],
            include: [materialInclude],
            order: [
                [Sequelize.fn("length", asText("SteelCoil.folio")), "ASC"],
                ["folio", "DESC"]
            ],
            limit: SUGGESTIONS_PER_KIND
        })
        for (const coil of coils) matches.push({ kind: "coil", coil })

        const orders = await ProductionOrder.findAll({
            where: startsWith(asText("ProductionOrder.number"), q),
            include: orderSummaryIncludes,
            order: [
                [Sequelize.fn("length", asText("ProductionOrder.number")), "ASC"],
                ["number", "DESC"]
            ],
            limit: SUGGESTIONS_PER_KIND
        })
        for (const order of orders) matches.push({ kind: "order", order: orderSummary(order) })

        // A lot starts with its julian day: the newest orders first
        const lotOrders = await ProductionOrder.findAll({
            where: { lot: { [Op.like]: likeStartsWith(q) } },
            include: orderSummaryIncludes,
            order: [
                ["createdAt", "DESC"],
                ["id", "DESC"]
            ],
            limit: SUGGESTIONS_PER_KIND
        })
        for (const order of lotOrders) matches.push({ kind: "lot", order: orderSummary(order) })
    }

    // Each invoice once for each supplier, with its coils
    const invoices = await db.query<{
        invoice: string
        supplierId: number | null
        coilCount: number
    }>(
        `SELECT "invoice", "supplierId", COUNT(*)::int AS "coilCount" FROM "steel_coils"
         WHERE "invoice" ILIKE :pattern GROUP BY "invoice", "supplierId"
         ORDER BY length("invoice"), "invoice" LIMIT :limit`,
        {
            replacements: { pattern: likeContains(q), limit: SUGGESTIONS_PER_KIND },
            type: QueryTypes.SELECT
        }
    )
    const supplierIds = invoices.flatMap(({ supplierId }) => (supplierId ? [supplierId] : []))
    const suppliers = supplierIds.length
        ? await Supplier.findAll({
              where: { id: supplierIds },
              attributes: ["id", "name", "isActive"]
          })
        : []
    for (const { invoice, supplierId, coilCount } of invoices) {
        matches.push({
            kind: "invoice",
            invoice,
            supplier: suppliers.find((supplier) => supplier.id === supplierId) ?? null,
            coilCount
        })
    }

    const pattern = likeContains(q)
    const partNumbers = await PartNumber.findAll({
        where: { [Op.or]: [{ code: { [Op.iLike]: pattern } }, { name: { [Op.iLike]: pattern } }] },
        attributes: ["id", "code", "name", "isActive"],
        order: [
            [Sequelize.fn("length", Sequelize.col("code")), "ASC"],
            ["code", "ASC"]
        ],
        limit: SUGGESTIONS_PER_KIND
    })
    for (const partNumber of partNumbers) matches.push({ kind: "partNumber", partNumber })

    res.json({ data: matches })
}

// The pieces each part number of an order gave, and what entered the stock when it closed
const partTotals = [
    [
        literal(
            `(SELECT COALESCE(SUM(hp."pieces"), 0)::int FROM "production_order_hour_parts" hp WHERE hp."orderPartId" = "ProductionOrderPart"."id")`
        ),
        "pieces"
    ],
    [
        literal(
            `(SELECT COALESCE(SUM(hp."scrapPieces"), 0)::int FROM "production_order_hour_parts" hp WHERE hp."orderPartId" = "ProductionOrderPart"."id")`
        ),
        "scrapPieces"
    ],
    [
        literal(
            `(SELECT m."quantity" FROM "finished_product_movements" m WHERE m."kind" = 'production' AND m."orderId" = "ProductionOrderPart"."orderId" AND m."partNumberId" = "ProductionOrderPart"."partNumberId" LIMIT 1)`
        ),
        "enteredPieces"
    ],
    [
        literal(
            `(SELECT m."day" FROM "finished_product_movements" m WHERE m."kind" = 'production' AND m."orderId" = "ProductionOrderPart"."orderId" AND m."partNumberId" = "ProductionOrderPart"."partNumberId" LIMIT 1)`
        ),
        "enteredDay"
    ]
] as [ReturnType<typeof literal>, string][]

// The part numbers of some orders with their pieces, each order's in the die's order
async function partsOf(orderIds: number[]) {
    const parts = await ProductionOrderPart.findAll({
        where: { orderId: orderIds },
        attributes: ["id", "orderId", "position", "goalPieces", ...partTotals],
        include: [{ model: PartNumber, attributes: ["id", "code", "name"] }],
        order: [
            ["position", "ASC"],
            ["partNumber", "code", "ASC"]
        ]
    })
    return (orderId: number) =>
        parts
            .filter((part) => part.orderId === orderId)
            .map((part) => {
                const { orderId: _, ...rest } = part.toJSON()
                return rest
            })
}

// The coil's side of a chain: its supplier and invoice, with how many coils came on it
async function coilLink(coil: SteelCoil) {
    const invoiceCoilCount = await SteelCoil.count({ where: sameInvoice(coil) })
    return {
        id: coil.id,
        folio: coil.folio,
        coilNumber: coil.coilNumber,
        weightKg: coil.weightKg,
        status: coil.status,
        invoice: coil.invoice,
        invoiceCoilCount,
        material: coil.material,
        supplier: coil.supplier ?? null
    }
}

// Every order of a coil, the deactivated ones too: they used a subfolio but made no product
async function ordersOfCoil(coilId: number) {
    const orders = await ProductionOrder.findAll({
        where: { coilId },
        attributes: [
            "id",
            "number",
            "coilId",
            "coilSequence",
            "lot",
            "status",
            "inactiveReason",
            "startWeightKg",
            "orderDate",
            "closedAt"
        ],
        include: orderSummaryIncludes,
        order: [["coilSequence", "ASC"]]
    })
    const parts = await partsOf(orders.map((order) => order.id))
    return orders.map((order) => ({
        ...orderSummary(order),
        inactiveReason: order.inactiveReason,
        startWeightKg: order.startWeightKg,
        orderDate: order.orderDate,
        closedAt: order.closedAt,
        parts: parts(order.id)
    }))
}

const coilChainIncludes = [materialInclude, supplierInclude]

// The chain of one order: where its steel came from and what it made, with the other orders of
// its coil, in case the coil turns out bad
export const getOrderTrace: RequestHandler<{ id: string }> = async (req, res) => {
    const order = await ProductionOrder.findByPk(req.params.id, {
        include: [
            { model: SteelCoil, include: coilChainIncludes },
            { model: Press, attributes: ["id", "number"] },
            { model: Die, attributes: ["id", "name"] }
        ]
    })
    if (!order) {
        return res.status(404).json({ errors: [apiError("order_not_found")] })
    }
    const parts = await partsOf([order.id])
    res.json({
        data: {
            coil: await coilLink(order.coil!),
            order: {
                ...orderSummary(order),
                shift: order.shift,
                orderDate: order.orderDate,
                closedAt: order.closedAt,
                startWeightKg: order.startWeightKg,
                inactiveReason: order.inactiveReason,
                die: order.die
            },
            parts: parts(order.id),
            coilOrders: await ordersOfCoil(order.coilId)
        }
    })
}

// The chain of a coil: its supplier and invoice, and each of its subfolios with what it made
export const getCoilTrace: RequestHandler<{ id: string }> = async (req, res) => {
    const coil = await SteelCoil.findByPk(req.params.id, { include: coilChainIncludes })
    if (!coil) {
        return res.status(404).json({ errors: [apiError("coil_not_found")] })
    }
    res.json({ data: { coil: await coilLink(coil), orders: await ordersOfCoil(coil.id) } })
}

// The orders a part number came out of, newest first: the open ones, which are still making
// it, then by when they closed. A deactivated order made nothing
export const getPartNumberTrace: RequestHandler<{ id: string }> = async (req, res) => {
    const { page = 1, limit = 20 } = matchedData(req)
    const partNumber = req.partNumber!

    const { rows, meta } = await findPage(page, limit, (window) =>
        ProductionOrderPart.findAndCountAll({
            where: { partNumberId: partNumber.id },
            attributes: ["id", "position", "goalPieces", ...partTotals],
            include: [
                {
                    model: ProductionOrder,
                    attributes: ["id", "number", "coilSequence", "lot", "status", "closedAt"],
                    where: { status: { [Op.ne]: "inactive" } },
                    include: orderSummaryIncludes
                }
            ],
            order: [
                [literal(`CASE WHEN "order"."status" = 'open' THEN 0 ELSE 1 END`), "ASC"],
                ["order", "closedAt", "DESC"],
                ["order", "number", "DESC"]
            ],
            ...window
        })
    )
    res.json({
        data: {
            partNumber: { id: partNumber.id, code: partNumber.code, name: partNumber.name },
            orders: rows.map((row) => {
                const { order, ...part } = row.toJSON()
                return {
                    ...part,
                    order: {
                        ...orderSummary(row.order!),
                        closedAt: row.order!.closedAt,
                        coil: { id: row.order!.coil!.id, folio: row.order!.coil!.folio }
                    }
                }
            })
        },
        meta
    })
}

// The coils of an invoice, of each supplier that sent one with that text
export const getInvoiceTrace: RequestHandler = async (req, res) => {
    const { invoice } = matchedData(req) as { invoice: string }
    const coils = await SteelCoil.findAll({
        where: sameText("invoice", invoice),
        attributes: [
            "id",
            "folio",
            "invoice",
            "coilNumber",
            "weightKg",
            "status",
            "supplierId",
            [
                literal(
                    `(SELECT COUNT(*)::int FROM "production_orders" o WHERE o."coilId" = "SteelCoil"."id" AND o."status" <> 'inactive')`
                ),
                "orderCount"
            ]
        ],
        include: coilChainIncludes,
        order: [["folio", "ASC"]]
    })
    if (coils.length === 0) {
        return res.status(404).json({ errors: [apiError("invoice_not_found")] })
    }
    res.json({ data: coils })
}

import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, Transaction } from "sequelize"
import db from "../config/db"
import Die from "../models/Die.model"
import DieCard from "../models/DieCard.model"
import ProductionOrder from "../models/ProductionOrder.model"
import SteelCoil from "../models/SteelCoil.model"

// What a card says of its order: its number and subfolio
const cardOrderInclude = {
    model: ProductionOrder,
    attributes: ["id", "number", "coilSequence"],
    include: [{ model: SteelCoil, attributes: ["id", "folio"] }]
}

function cardBody(card: DieCard) {
    const order = card.order
    return {
        id: card.id,
        kind: card.kind,
        day: card.day,
        reason: card.reason,
        maintenanceFolio: card.maintenanceFolio,
        order: order
            ? {
                  id: order.id,
                  number: order.number,
                  subfolio: `${order.coil!.folio}.${order.coilSequence}`
              }
            : null,
        createdAt: card.createdAt
    }
}

// The red card that sent each of some dies to repair, for those still in it: what is wrong,
// since when, the folio and the order, if one closed with it
export async function repairsOf(dies: Pick<Die, "id" | "inRepair">[]) {
    const ids = dies.filter((die) => die.inRepair).map((die) => die.id)
    if (ids.length === 0) return () => null
    const cards = await DieCard.findAll({
        where: { dieId: { [Op.in]: ids }, kind: "red" },
        include: [cardOrderInclude],
        order: [
            ["day", "DESC"],
            ["id", "DESC"]
        ]
    })
    return (die: Pick<Die, "id" | "inRepair">) => {
        if (!die.inRepair) return null
        const card = cards.find((each) => each.dieId === die.id)
        return card ? cardBody(card) : null
    }
}

// A die as the API gives it: with the card that sent it to repair, while it is in it
export async function withRepair(dies: Die[]) {
    const repairOf = await repairsOf(dies)
    return dies.map((die) => ({ ...die.toJSON(), repair: repairOf(die) }))
}

// The die again, under a lock: a closing or another click may change it at the same time
const lockedDie = (id: number, transaction: Transaction) =>
    Die.findByPk(id, { lock: transaction.LOCK.UPDATE, transaction })

// The die's history: each closing's card, each trip to repair and each release, newest first.
// Orders closed before the cards existed are not in it
export const getDieCards: RequestHandler<{ id: string }> = async (req, res) => {
    const cards = await DieCard.findAll({
        where: { dieId: req.die!.id },
        include: [cardOrderInclude],
        order: [
            ["day", "DESC"],
            ["id", "DESC"]
        ]
    })
    res.json({ data: cards.map(cardBody) })
}

// Maintenance saw the damage with no order closing: a red card from the catalog. It puts the
// die in repair, as one from a closing would
export const sendDieToRepair: RequestHandler<{ id: string }> = async (req, res) => {
    const { day, reason, maintenanceFolio } = matchedData(req)
    const result = await db.transaction(async (transaction) => {
        const die = (await lockedDie(req.die!.id, transaction))!
        if (!die.isActive) return { conflict: "Die is inactive" }
        if (die.inRepair) return { conflict: "Die is already in repair" }
        const card = await DieCard.create(
            {
                dieId: die.id,
                kind: "red",
                orderId: null,
                day,
                reason,
                maintenanceFolio: maintenanceFolio || null
            },
            { transaction }
        )
        await die.update({ inRepair: true }, { transaction })
        return { card }
    })
    if ("conflict" in result) {
        return res.status(409).json({ errors: [{ msg: result.conflict }] })
    }
    res.status(201).json({ data: cardBody(result.card!) })
}

// The die is back from repair: it can go in a new order again. Not on a day before it was
// sent to repair
export const releaseDie: RequestHandler<{ id: string }> = async (req, res) => {
    const { day, reason } = matchedData(req)
    const result = await db.transaction(async (transaction) => {
        const die = (await lockedDie(req.die!.id, transaction))!
        if (!die.inRepair) return { conflict: "Die is not in repair" }
        const red = await DieCard.findOne({
            where: { dieId: die.id, kind: "red" },
            order: [
                ["day", "DESC"],
                ["id", "DESC"]
            ],
            transaction
        })
        if (red && day < red.day) {
            return { invalid: { msg: "Release day cannot be before the repair", path: "day" } }
        }
        const card = await DieCard.create(
            { dieId: die.id, kind: "released", orderId: null, day, reason },
            { transaction }
        )
        await die.update({ inRepair: false }, { transaction })
        return { card }
    })
    if ("conflict" in result) {
        return res.status(409).json({ errors: [{ msg: result.conflict }] })
    }
    if ("invalid" in result) {
        return res.status(400).json({ errors: [result.invalid] })
    }
    res.status(201).json({ data: cardBody(result.card!) })
}

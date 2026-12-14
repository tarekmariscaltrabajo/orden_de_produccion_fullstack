import { Op } from "sequelize"
import Die from "../models/Die.model"
import PartNumber from "../models/PartNumber.model"
import Press from "../models/Press.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import SteelCoil, { CoilStatus } from "../models/SteelCoil.model"
import { hoursInclude, partNumbersInclude } from "../models/includes"
import ChangeLog, { ChangeAction } from "../models/ChangeLog.model"
import User from "../models/User.model"
import { Person, personOf } from "./changeLog"
import { goalPieces, strokes } from "./orderMath"
import { startWeightOf } from "./orderPlan"

const round2 = (value: number) => Math.round(value * 100) / 100

// Every order of the coil, by subfolio, with what the detail shows of each: its press, part
// numbers and hours, so its strokes and steel used can be counted
async function ordersOf(coil: SteelCoil) {
    return ProductionOrder.findAll({
        where: { coilId: coil.id },
        include: [
            { model: Press, attributes: ["id", "number"] },
            { model: Die, attributes: ["id", "name", "kind", "piecesPerStroke"] },
            {
                model: ProductionOrderPart,
                attributes: ["id", "position", "piecesPerStroke", "goalPieces"],
                include: [{ model: PartNumber, attributes: ["id", "code", "name"] }],
                separate: true,
                order: [["position", "ASC"]]
            },
            hoursInclude
        ],
        order: [["coilSequence", "ASC"]]
    })
}

// One order as a consumption of the coil. A deactivated one used no steel: it keeps its
// subfolio and its reason only. The difference is what does not add up once it closed:
// start − steel used − tips and tails − leftover. Without tips and tails it includes them
function consumptionOf(coil: SteelCoil, order: ProductionOrder) {
    const inactive = order.status === "inactive"
    const used = inactive ? null : order.steelUsedKg!
    const difference =
        order.status === "closed"
            ? round2(
                  order.startWeightKg -
                      used! -
                      (order.tipsAndTailsKg ?? 0) -
                      (order.leftoverKg ?? 0)
              )
            : null
    return {
        id: order.id,
        number: order.number,
        subfolio: `${coil.folio}.${order.coilSequence}`,
        coilSequence: order.coilSequence,
        lot: order.lot,
        shift: order.shift,
        pressNumber: order.press!.number,
        status: order.status,
        startWeightKg: order.startWeightKg,
        strokesUsed: inactive ? null : order.strokesUsed!,
        steelUsedKg: used,
        tipsAndTailsKg: order.tipsAndTailsKg,
        steelFinished: order.steelFinished,
        leftoverKg: order.leftoverKg,
        differenceKg: difference,
        inactiveReason: order.inactiveReason,
        createdAt: order.createdAt,
        closedAt: order.closedAt
    }
}

// The part numbers a die makes, by position, as an order would take them: its active ones
type DiePart = Pick<ProductionOrderPart, "position" | "piecesPerStroke"> & {
    partNumber: Pick<PartNumber, "id" | "code" | "name">
}
function partsOfDie(die: Die): DiePart[] {
    return (die.partNumbers ?? [])
        .filter((part) => part.isActive && part.position)
        .map((part) => ({
            position: part.position!,
            piecesPerStroke: die.piecesPerStroke,
            partNumber: { id: part.id, code: part.code, name: part.name }
        }))
}

// What the coil's next order would start with, and the pieces it would give with the die of
// its earlier orders: a coil always runs on the same die. A coil that has not run yet goes to
// the die of its material, if one has it. None while an order has it on a press, nor for a
// consumed or inactive coil
function nextOrderOf(coil: SteelCoil, orders: ProductionOrder[], materialDie: Die | null) {
    const used = orders.filter((order) => order.status !== "inactive")
    if (coil.status === "consumed" || coil.status === "inactive") return null
    if (used.some((order) => order.status === "open")) return null

    const last = used.at(-1)
    const startWeightKg = startWeightOf(coil, last)
    const strokeCount = strokes(startWeightKg, coil.grossWeightKg)
    const sequence = orders.length > 0 ? orders.at(-1)!.coilSequence + 1 : 0
    const die = last ? last.die! : materialDie
    const parts: DiePart[] = last
        ? (last.parts ?? []).map((part) => ({
              position: part.position,
              piecesPerStroke: part.piecesPerStroke,
              partNumber: part.partNumber!
          }))
        : materialDie
          ? partsOfDie(materialDie)
          : []
    return {
        subfolio: `${coil.folio}.${sequence}`,
        startWeightKg,
        strokes: strokeCount,
        die: die
            ? { id: die.id, name: die.name, kind: die.kind, piecesPerStroke: die.piecesPerStroke }
            : null,
        // Where the die comes from: the coil's orders, or its material when it has none
        dieFrom: last ? "orders" : materialDie ? "material" : null,
        parts: parts.map((part) => ({
            position: part.position,
            piecesPerStroke: part.piecesPerStroke,
            goalPieces: goalPieces(strokeCount, part.piecesPerStroke, coil.scrapPercent),
            partNumber: {
                id: part.partNumber.id,
                code: part.partNumber.code,
                name: part.partNumber.name
            }
        }))
    }
}

type OrderOfEvent = { id: number; number: number; subfolio: string }
type LogEvent = { by: Person } & (
    | { at: Date; event: "registered"; weightKg: number }
    | {
          at: Date
          event: "orderCreated"
          order: OrderOfEvent
          startWeightKg: number
          otherMaterial: { dieName: string; authorizedBy: string; reason: string } | null
          coilStatus: CoilStatus
      }
    | {
          at: Date
          event: "orderClosed"
          order: OrderOfEvent
          steelFinished: boolean | null
          leftoverKg: number | null
          coilStatus: CoilStatus
      }
    | {
          at: Date
          event: "orderDeactivated"
          order: OrderOfEvent
          reason: string | null
          coilStatus: CoilStatus
      }
    | { at: Date; event: "coilDeactivated"; reason: string | null }
)

// Who did each thing to the coil and to its orders, the last time. Null for what was done
// before the app had users
async function whoDid(coil: SteelCoil, orders: ProductionOrder[]) {
    const log = await ChangeLog.findAll({
        where: {
            [Op.or]: [
                { entity: "coil", entityId: coil.id, action: ["created", "deactivated"] },
                {
                    entity: "order",
                    entityId: orders.map((order) => order.id),
                    action: ["created", "closed", "deactivated"]
                }
            ]
        },
        attributes: ["id", "entity", "entityId", "action"],
        include: [{ model: User, attributes: ["id", "name"] }],
        order: [["id", "DESC"]]
    })
    return (entity: "coil" | "order", entityId: number, action: ChangeAction) =>
        personOf(
            log.find(
                (change) =>
                    change.entity === entity &&
                    change.entityId === entityId &&
                    change.action === action
            )?.user
        )
}

// The coil's log, from what its orders say, newest first: when it was registered, each order
// created, closed or deactivated, with the status each left the coil in, and its own
// deactivation. An order cannot change once deactivated, so its last change is when it was
async function logOf(coil: SteelCoil, orders: ProductionOrder[]) {
    const who = await whoDid(coil, orders)
    const events: LogEvent[] = []
    let anyClosed = false
    for (const order of orders) {
        const ofEvent = {
            id: order.id,
            number: order.number,
            subfolio: `${coil.folio}.${order.coilSequence}`
        }
        events.push({
            at: order.createdAt,
            event: "orderCreated",
            by: who("order", order.id, "created"),
            order: ofEvent,
            startWeightKg: order.startWeightKg,
            otherMaterial: order.otherMaterialAuthorizedBy
                ? {
                      dieName: order.die!.name,
                      authorizedBy: order.otherMaterialAuthorizedBy,
                      reason: order.otherMaterialReason ?? ""
                  }
                : null,
            coilStatus: "in_process"
        })
        if (order.status === "closed") {
            anyClosed = true
            events.push({
                at: order.closedAt ?? order.updatedAt,
                event: "orderClosed",
                by: who("order", order.id, "closed"),
                order: ofEvent,
                steelFinished: order.steelFinished,
                leftoverKg: order.leftoverKg,
                coilStatus: order.steelFinished ? "consumed" : "partial"
            })
        }
        if (order.status === "inactive") {
            events.push({
                at: order.updatedAt,
                event: "orderDeactivated",
                by: who("order", order.id, "deactivated"),
                order: ofEvent,
                reason: order.inactiveReason,
                coilStatus: anyClosed ? "partial" : "available"
            })
        }
    }
    if (coil.status === "inactive") {
        events.push({
            at: coil.updatedAt,
            event: "coilDeactivated",
            by: who("coil", coil.id, "deactivated"),
            reason: coil.inactiveReason
        })
    }
    // Newest first. Events at the same moment keep the order they happened in, reversed. The
    // registration goes last whatever its date: nothing happens to a coil before it
    const registered: LogEvent = {
        at: coil.createdAt,
        event: "registered",
        by: who("coil", coil.id, "created"),
        weightKg: coil.weightKg
    }
    return [
        ...events
            .map((event, index) => ({ event, index }))
            .sort((a, b) => b.event.at.getTime() - a.event.at.getTime() || b.index - a.index)
            .map(({ event }) => event),
        registered
    ]
}

// The die of the coil's material, with its part numbers, for a coil that has not run yet
function dieOfMaterial(coil: SteelCoil) {
    return Die.findOne({
        where: { materialId: coil.materialId, isActive: true },
        attributes: ["id", "name", "kind", "piecesPerStroke"],
        include: [partNumbersInclude]
    })
}

// What the coil's detail adds to its data: its consumptions, its next order and its log
export async function historyOf(coil: SteelCoil) {
    const orders = await ordersOf(coil)
    const ran = orders.some((order) => order.status !== "inactive")
    const materialDie = ran ? null : await dieOfMaterial(coil)
    return {
        consumptions: orders.map((order) => consumptionOf(coil, order)),
        nextOrder: nextOrderOf(coil, orders, materialDie),
        log: await logOf(coil, orders)
    }
}

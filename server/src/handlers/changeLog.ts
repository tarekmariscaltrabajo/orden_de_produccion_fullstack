import { Request, RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, Sequelize, Transaction, WhereOptions } from "sequelize"
import { PLANT_TIME_ZONE } from "../config/plant"
import ChangeLog, {
    ChangeAction,
    ChangeEntity,
    ChangeValue,
    FieldChange
} from "../models/ChangeLog.model"
import Role from "../models/Role.model"
import User from "../models/User.model"
import { findPage } from "./pagination"
import { likeContains } from "./search"

// A record as the log shows it: each field by name, with codes and names instead of ids
export type Snapshot = Record<string, ChangeValue | undefined>

type Change = {
    entity: ChangeEntity
    entityId: number
    label: string | number
    action: ChangeAction
    // Null before for something new, null after for something taken out
    before?: Snapshot | null
    after?: Snapshot | null
    detail?: ChangeLog["detail"]
    // Who did it, when it is not who makes the request
    userId?: number
}

// The fields that are different, empty ones as null
function differences(before: Snapshot | null | undefined, after: Snapshot | null | undefined) {
    const fields = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
    return [...fields]
        .map((field): FieldChange => ({
            field,
            from: before?.[field] ?? null,
            to: after?.[field] ?? null
        }))
        .filter(({ from, to }) => from !== to)
}

// Writes down who did something and what changed. Always in the transaction that makes the
// change: both are saved, or neither is. Saving a form without changing anything is not a change.
// A command run on the server has no request, so nobody is written down
export async function recordChange(
    req: Request | null,
    { entity, entityId, label, action, before, after, detail, userId }: Change,
    transaction: Transaction
) {
    const changes = differences(before, after)
    if (before && after && changes.length === 0) return
    await ChangeLog.create(
        {
            userId: userId ?? req?.user?.id ?? null,
            entity,
            entityId,
            label: String(label),
            action,
            changes,
            detail: detail ?? null
        },
        { transaction }
    )
}

export type Person = { id: number; name: string } | null

export const personOf = (user: User | null | undefined): Person =>
    user ? { id: user.id, name: user.name } : null

// Who did each thing to a record, the last time it was done. Null for what nobody did, and for
// what was done before the app knew who was using it
export async function peopleOf<Key extends string>(
    entity: ChangeEntity,
    entityId: number,
    actions: Record<Key, ChangeAction>
) {
    const wanted = Object.entries(actions) as [Key, ChangeAction][]
    const log = await ChangeLog.findAll({
        where: { entity, entityId, action: wanted.map(([, action]) => action) },
        attributes: ["id", "action"],
        include: [{ model: User, attributes: ["id", "name"] }],
        order: [["id", "DESC"]]
    })
    return Object.fromEntries(
        wanted.map(([key, action]) => [
            key,
            personOf(log.find((change) => change.action === action)?.user)
        ])
    ) as Record<Key, Person>
}

// The day of the change, in the plant's time zone
const changeDay = Sequelize.cast(
    Sequelize.fn("timezone", PLANT_TIME_ZONE, Sequelize.col("ChangeLog.createdAt")),
    "DATE"
)

// Everything that was changed, the newest first. The role is the one the person has today: the
// log does not keep the one they had
export const getChanges: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, search, userId, entity, dateFrom, dateTo } = matchedData(req)

    const conditions: WhereOptions<ChangeLog>[] = []
    // What the plant calls the record: the order's number, the coil's folio, a code or a name
    if (search) conditions.push({ label: { [Op.iLike]: likeContains(search) } })
    if (userId) conditions.push({ userId })
    if (entity) conditions.push({ entity })
    // Both days count
    if (dateFrom) conditions.push(Sequelize.where(changeDay, Op.gte, dateFrom))
    if (dateTo) conditions.push(Sequelize.where(changeDay, Op.lte, dateTo))

    const { rows, meta } = await findPage(page, limit, (window) =>
        ChangeLog.findAndCountAll({
            where: { [Op.and]: conditions },
            attributes: { exclude: ["userId"] },
            include: [
                {
                    model: User,
                    attributes: ["id", "name"],
                    include: [{ model: Role, attributes: ["id", "name", "isAdmin"] }]
                }
            ],
            // By id and not by date: two changes of one request can have the same time
            order: [["id", "DESC"]],
            ...window
        })
    )
    res.json({ data: rows, meta })
}

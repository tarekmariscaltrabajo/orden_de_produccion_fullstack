import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal, Op, Transaction, WhereOptions } from "sequelize"
import db from "../config/db"
import Role from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { recordChange } from "./changeLog"
import { hashSecret, temporarySecret } from "./credentials"
import { findPage } from "./pagination"
import { likeContains } from "./search"
import { activeFirst, column, sortOrder, SortColumns, text } from "./sort"

// The columns the list can be sorted by
export const userSorts: SortColumns = {
    username: [text("User.username")],
    name: [text("User.name")],
    role: [text("role.name")],
    lastLogin: [column("User.lastLoginAt")],
    status: [activeFirst("User.isActive")]
}

const roleInclude = { model: Role, attributes: ["id", "name", "isAdmin"] }

// A user as the API shows it: the hash, the tries and the lock never go out
const userBody = (user: User) => ({
    id: user.id,
    username: user.username,
    name: user.name,
    role: { id: user.role!.id, name: user.role!.name, isAdmin: user.role!.isAdmin },
    isActive: user.isActive,
    mustChangeSecret: user.mustChangeSecret,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
})

const snapshot = (user: User) => ({
    username: user.username,
    name: user.name,
    role: user.role!.name,
    isActive: user.isActive
})

// A new temporary PIN or password. It starts over: no tries counted, nobody waiting
async function newSecret(isAdmin: boolean) {
    const secret = temporarySecret(isAdmin)
    const values = {
        secretHash: await hashSecret(secret),
        mustChangeSecret: true,
        failedAttempts: 0,
        lockedUntil: null
    }
    return { secret, values }
}

export const getUsers: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, includeInactive, search, sort, direction } = matchedData(req)

    const where: WhereOptions<User> = {}
    if (includeInactive !== "true") {
        where.isActive = true
    }
    if (search) {
        const pattern = likeContains(search)
        Object.assign(where, {
            [Op.or]: [{ username: { [Op.iLike]: pattern } }, { name: { [Op.iLike]: pattern } }]
        })
    }

    const { rows, meta } = await findPage(page, limit, (window) =>
        User.findAndCountAll({
            where,
            include: [roleInclude],
            order: sortOrder(userSorts, [["name", "ASC"]], sort, direction),
            ...window
        })
    )
    res.json({ data: rows.map(userBody), meta })
}

export const getUserById: RequestHandler<{ id: string }> = async (req, res) => {
    res.json({ data: userBody(req.targetUser!) })
}

// The roles a user can have, with how many active users each one has
export const getRoles: RequestHandler = async (req, res) => {
    const roles = await Role.findAll({
        attributes: [
            "id",
            "name",
            "isAdmin",
            [
                literal(
                    `(SELECT COUNT(*)::int FROM users WHERE users."roleId" = "Role"."id" AND users."isActive")`
                ),
                "userCount"
            ]
        ],
        order: [["id", "ASC"]]
    })
    res.json({ data: roles })
}

const roleMissing = { errors: [{ msg: "Role does not exist", path: "roleId" }] }

// The temporary PIN or password goes out only in this answer, for the administrator to hand it
// over: nobody can read it again, and no cache should keep it
export const createUser: RequestHandler = async (req, res) => {
    const { username, name, roleId } = matchedData(req)
    const role = await Role.findByPk(roleId)
    if (!role) return res.status(400).json(roleMissing)

    const { secret, values } = await newSecret(role.isAdmin)
    const user = await db.transaction(async (transaction) => {
        const created = await User.create({ username, name, roleId, ...values }, { transaction })
        await created.reload({ include: [roleInclude], transaction })
        await recordChange(
            req,
            {
                entity: "user",
                entityId: created.id,
                label: created.username,
                action: "created",
                after: snapshot(created)
            },
            transaction
        )
        return created
    })
    res.set("Cache-Control", "no-store")
    res.status(201).json({ data: userBody(user), temporarySecret: secret })
}

// Whether another active administrator stays if this one leaves. All of them are locked, so two
// administrators cannot take each other out at the same time
async function anotherAdmin(userId: number, transaction: Transaction) {
    const roles = await Role.findAll({ where: { isAdmin: true }, attributes: ["id"], transaction })
    const admins = await User.findAll({
        where: { isActive: true, roleId: roles.map((role) => role.id) },
        attributes: ["id"],
        order: [["id", "ASC"]],
        transaction,
        lock: transaction.LOCK.UPDATE
    })
    return admins.some((admin) => admin.id !== userId)
}

// Edits a user. Deactivating them closes their sessions. Becoming an administrator, or no
// longer being one, changes a PIN for a password or the other way: they get a temporary one
export const updateUser: RequestHandler<{ id: string }> = async (req, res) => {
    const { username, name, roleId, isActive } = matchedData(req)
    const user = req.targetUser!
    const role = await Role.findByPk(roleId)
    if (!role) return res.status(400).json(roleMissing)

    const renewed = role.isAdmin !== user.role!.isAdmin ? await newSecret(role.isAdmin) : undefined

    const saved = await db.transaction(async (transaction) => {
        const leavesAdmins =
            user.isActive && user.role!.isAdmin && !(isActive === true && role.isAdmin)
        if (leavesAdmins && !(await anotherAdmin(user.id, transaction))) return false

        const before = snapshot(user)
        await user.update({ username, name, roleId, isActive, ...renewed?.values }, { transaction })
        await user.reload({ include: [roleInclude], transaction })
        if (!isActive || renewed) {
            await Session.destroy({ where: { userId: user.id }, transaction })
        }
        await recordChange(
            req,
            {
                entity: "user",
                entityId: user.id,
                label: user.username,
                action: "edited",
                before,
                after: snapshot(user)
            },
            transaction
        )
        return true
    })
    if (!saved) {
        return res.status(409).json({
            errors: [{ msg: "At least one active administrator must stay" }]
        })
    }
    res.set("Cache-Control", "no-store")
    res.json({ data: userBody(user), temporarySecret: renewed?.secret ?? null })
}

// A new temporary PIN or password, for whoever forgot theirs. It also ends the wait after too
// many wrong tries, and closes the sessions they had
export const resetSecret: RequestHandler<{ id: string }> = async (req, res) => {
    const user = req.targetUser!
    if (!user.isActive) {
        return res.status(409).json({ errors: [{ msg: "User is inactive" }] })
    }
    const { secret, values } = await newSecret(user.role!.isAdmin)
    await db.transaction(async (transaction) => {
        await user.update(values, { transaction })
        await Session.destroy({ where: { userId: user.id }, transaction })
        await recordChange(
            req,
            { entity: "user", entityId: user.id, label: user.username, action: "secret_reset" },
            transaction
        )
    })
    res.set("Cache-Control", "no-store")
    res.json({ data: userBody(user), temporarySecret: secret })
}

// For the command that creates the first administrator, when nobody can sign in to do it. Run
// again for an administrator who exists, it gives them a new password: the way back in when the
// only one forgot theirs
export async function rescueAdmin(username: string, name?: string) {
    const role = await Role.findOne({ where: { isAdmin: true } })
    if (!role) throw new Error("There is no administrator role. Run the migrations first")
    const { secret, values } = await newSecret(true)

    return db.transaction(async (transaction) => {
        const user = await User.findOne({
            where: { username },
            transaction,
            lock: transaction.LOCK.UPDATE
        })
        if (!user) {
            if (!name) throw new Error("A new administrator needs a name")
            await User.create({ username, name, roleId: role.id, ...values }, { transaction })
            return { created: true, secret }
        }
        if (user.roleId !== role.id) throw new Error(`${username} is not an administrator`)
        await user.update({ ...values, isActive: true }, { transaction })
        await Session.destroy({ where: { userId: user.id }, transaction })
        return { created: false, secret }
    })
}

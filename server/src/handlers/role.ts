import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { literal } from "sequelize"
import db from "../config/db"
import Role, { Permission, PERMISSIONS, permissionsOf } from "../models/Role.model"
import User from "../models/User.model"
import { normalUsername } from "../domain/username"
import { recordChange, Snapshot } from "../domain/changeLog"

const userCount = literal(
    `(SELECT COUNT(*)::int FROM users WHERE users."roleId" = "Role"."id" AND users."isActive")`
)

// A role as the API shows it. The administrator's says everything it can do, like the others
const roleBody = (role: Role) => ({
    id: role.id,
    name: role.name,
    isAdmin: role.isAdmin,
    permissions: permissionsOf(role),
    isActive: role.isActive,
    userCount: Number(role.get("userCount") ?? 0)
})

// Each permission as a field of its own, so the log says which ones were given or taken away
function snapshot(role: Role): Snapshot {
    const values: Snapshot = { name: role.name, isActive: role.isActive }
    for (const permission of PERMISSIONS) {
        values[`permissions.${permission}`] = role.permissions.includes(permission)
    }
    return values
}

// In the order of the table, each once
const sorted = (permissions: Permission[]) =>
    PERMISSIONS.filter((permission) => permissions.includes(permission))

// Another role with the same name, without minding capitals or accents: "lider" is "Líder"
async function sameName(name: string, exceptId?: number) {
    const roles = await Role.findAll({ attributes: ["id", "name"] })
    return roles.some(
        (role) => role.id !== exceptId && normalUsername(role.name) === normalUsername(name)
    )
}

const nameTaken = { errors: [{ msg: "Name already exists", path: "name" }] }

const withCount = {
    attributes: { include: [[userCount, "userCount"]] as [typeof userCount, string][] }
}

// The roles with what each one can do and its active users, in the order they were created
export const getRoles: RequestHandler = async (req, res) => {
    const { includeInactive } = matchedData(req)
    const roles = await Role.findAll({
        ...withCount,
        where: includeInactive === "true" ? {} : { isActive: true },
        order: [["id", "ASC"]]
    })
    res.json({ data: roles.map(roleBody) })
}

export const getRoleById: RequestHandler<{ id: string }> = async (req, res) => {
    const role = await Role.findByPk(req.role!.id, { ...withCount, rejectOnEmpty: true })
    res.json({ data: roleBody(role) })
}

export const createRole: RequestHandler = async (req, res) => {
    const { name, permissions } = matchedData(req)
    if (await sameName(name)) return res.status(409).json(nameTaken)

    const role = await db.transaction(async (transaction) => {
        const created = await Role.create(
            { name, permissions: sorted(permissions) },
            { transaction }
        )
        await recordChange(
            req,
            {
                entity: "role",
                entityId: created.id,
                label: created.name,
                action: "created",
                after: snapshot(created)
            },
            transaction
        )
        return created
    })
    res.status(201).json({ data: roleBody(role) })
}

// The change counts from the next request of whoever has the role: each one reads it again.
// The administrator's role stays as it is, so there is always somebody who can do everything
export const updateRole: RequestHandler<{ id: string }> = async (req, res) => {
    const { name, permissions, isActive } = matchedData(req)
    const { id, isAdmin } = req.role!
    if (isAdmin) {
        return res.status(409).json({ errors: [{ msg: "The administrator's role cannot change" }] })
    }
    if (await sameName(name, id)) return res.status(409).json(nameTaken)

    const saved = await db.transaction(async (transaction) => {
        // Locked, so nobody gets the role while it is being deactivated
        const role = await Role.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
            rejectOnEmpty: true
        })
        const users = await User.count({ where: { roleId: id, isActive: true }, transaction })
        if (!isActive && users > 0) return false

        const before = snapshot(role)
        await role.update({ name, permissions: sorted(permissions), isActive }, { transaction })
        await recordChange(
            req,
            {
                entity: "role",
                entityId: id,
                label: role.name,
                action: "edited",
                before,
                after: snapshot(role)
            },
            transaction
        )
        return true
    })
    if (!saved) {
        return res.status(409).json({
            errors: [{ msg: "A role with active users cannot be deactivated", path: "isActive" }]
        })
    }
    const role = await Role.findByPk(id, { ...withCount, rejectOnEmpty: true })
    res.json({ data: roleBody(role) })
}

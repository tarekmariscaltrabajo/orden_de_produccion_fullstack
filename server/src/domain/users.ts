import db from "../config/db"
import Role from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { recordChange } from "./changeLog"
import { hashSecret, temporarySecret } from "./credentials"

export const roleInclude = { model: Role, attributes: ["id", "name", "isAdmin"] }

// A user as the change log shows it
export const userSnapshot = (user: User) => ({
    username: user.username,
    name: user.name,
    role: user.role!.name,
    isActive: user.isActive
})

// A new temporary PIN or password. It starts over: no tries counted, nobody waiting
export async function newSecret(isAdmin: boolean) {
    const secret = temporarySecret(isAdmin)
    const values = {
        secretHash: await hashSecret(secret),
        mustChangeSecret: true,
        failedAttempts: 0,
        lockedUntil: null
    }
    return { secret, values }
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
            const created = await User.create(
                { username, name, roleId: role.id, ...values },
                { transaction }
            )
            await created.reload({ include: [roleInclude], transaction })
            await recordChange(
                null,
                {
                    entity: "user",
                    entityId: created.id,
                    label: username,
                    action: "created",
                    after: userSnapshot(created)
                },
                transaction
            )
            return { created: true, secret }
        }
        if (user.roleId !== role.id) throw new Error(`${username} is not an administrator`)
        const record = { entity: "user", entityId: user.id, label: username } as const
        await recordChange(
            null,
            {
                ...record,
                action: "edited",
                before: { isActive: user.isActive },
                after: { isActive: true }
            },
            transaction
        )
        await user.update({ ...values, isActive: true }, { transaction })
        await Session.destroy({ where: { userId: user.id }, transaction })
        await recordChange(null, { ...record, action: "secret_reset" }, transaction)
        return { created: false, secret }
    })
}

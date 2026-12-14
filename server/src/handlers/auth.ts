import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op } from "sequelize"
import db from "../config/db"
import Role, { permissionsOf } from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { recordChange } from "../domain/changeLog"
import { hashSecret, isEasyPin, isPin, verifySecret } from "../domain/credentials"
import { clearSession, openSession, sendSession } from "../domain/session"
import { checkCredentials } from "../domain/signIn"

// Who is in, as the screens need it: with what they can do, to show only that. The hash and the
// tries never go out
const signedIn = (user: User) => ({
    id: user.id,
    username: user.username,
    name: user.name,
    role: {
        id: user.role!.id,
        name: user.role!.name,
        isAdmin: user.role!.isAdmin,
        permissions: permissionsOf(user.role!)
    },
    mustChangeSecret: user.mustChangeSecret
})

export const login: RequestHandler = async (req, res) => {
    const { username, secret } = matchedData(req) as { username: string; secret: string }

    const result = await db.transaction(async (transaction) => {
        const checked = await checkCredentials(username, secret, transaction)
        if ("status" in checked) return checked
        const { user } = checked
        await user.update({ lastLoginAt: new Date() }, { transaction, silent: true })
        return { user, token: await openSession(req, user.id, transaction) }
    })

    if ("status" in result) {
        const { status, msg, ...wait } = result
        return res.status(status).json({ errors: [{ msg }], ...wait })
    }
    await result.user.reload({ include: [Role] })
    sendSession(res, result.token)
    res.json({ data: signedIn(result.user) })
}

// Without a session it is fine too: the browser ends up without one either way
export const logout: RequestHandler = async (req, res) => {
    await req.session?.destroy()
    clearSession(res)
    res.status(204).end()
}

export const getMe: RequestHandler = async (req, res) => {
    res.json({ data: signedIn(req.user!) })
}

// What is wrong with the PIN or password somebody picks, if anything
function secretError(secret: string, isAdmin: boolean) {
    if (isAdmin) {
        return secret.length < 8 ? "Password must be at least 8 characters" : null
    }
    if (!isPin(secret)) return "PIN must be 4 digits"
    if (isEasyPin(secret)) return "PIN is too easy to guess"
    return null
}

// The first time in, or after an administrator gave a new one: the person picks their own, and
// only then can they use the app
export const chooseSecret: RequestHandler = async (req, res) => {
    const { secret } = matchedData(req) as { secret: string }
    const user = req.user!
    if (!user.mustChangeSecret) {
        return res.status(409).json({
            errors: [{ msg: "Only an administrator can give a new one" }]
        })
    }
    const error =
        secretError(secret, user.role!.isAdmin) ??
        ((await verifySecret(secret, user.secretHash))
            ? "Choose a different one from the temporary one"
            : null)
    if (error) {
        return res.status(400).json({ errors: [{ msg: error, path: "secret" }] })
    }

    const secretHash = await hashSecret(secret)
    await db.transaction(async (transaction) => {
        await user.update({ secretHash, mustChangeSecret: false }, { transaction })
        // Whoever else came in with the temporary one is out
        await Session.destroy({
            where: { userId: user.id, id: { [Op.ne]: req.session!.id } },
            transaction
        })
        await recordChange(
            req,
            { entity: "user", entityId: user.id, label: user.username, action: "secret_changed" },
            transaction
        )
    })
    res.json({ data: signedIn(user) })
}

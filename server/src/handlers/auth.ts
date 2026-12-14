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
import { apiError, ErrorCode } from "../domain/errors"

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
        const { status, error, ...wait } = result
        return res.status(status).json({ errors: [error], ...wait })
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
function secretError(secret: string, isAdmin: boolean): ErrorCode | null {
    if (isAdmin) {
        return secret.length < 8 ? "password_too_short" : null
    }
    if (!isPin(secret)) return "pin_not_4_digits"
    if (isEasyPin(secret)) return "pin_too_easy"
    return null
}

// The first time in, or after an administrator gave a new one: the person picks their own, and
// only then can they use the app
export const chooseSecret: RequestHandler = async (req, res) => {
    const { secret } = matchedData(req) as { secret: string }
    const user = req.user!
    if (!user.mustChangeSecret) {
        return res.status(409).json({
            errors: [apiError("secret_already_chosen")]
        })
    }
    const error =
        secretError(secret, user.role!.isAdmin) ??
        ((await verifySecret(secret, user.secretHash)) ? "secret_is_the_temporary" : null)
    if (error) {
        return res.status(400).json({ errors: [apiError(error, "secret")] })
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

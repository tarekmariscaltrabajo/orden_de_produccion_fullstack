import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, Transaction } from "sequelize"
import db from "../config/db"
import Role, { permissionsOf } from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { recordChange } from "./changeLog"
import { hashSecret, isEasyPin, isPin, verifyNobody, verifySecret } from "./credentials"
import { clearSession, openSession, sendSession } from "./session"

// Wrong tries in a row a user gets, and how long they wait after the last one. Without it, the
// 10,000 PINs could be tried in minutes; with it, they take days
export const MAX_ATTEMPTS = 5
const LOCK_MS = 5 * 60 * 1000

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

// The same answer whether the user does not exist, is inactive or the PIN is wrong
const wrongCredentials = {
    status: 401,
    msg: "Wrong user or PIN"
}
// With the seconds left, for the screen to count them down
const tooManyAttempts = (left: number) => ({
    status: 429,
    msg: "Too many wrong attempts. Try again in a few minutes",
    waitSeconds: Math.ceil(left / 1000)
})

// Whose username and PIN these are, or what to answer. The transaction has to be saved either
// way, to count the wrong tries: the ones at the sign-in and the ones to authorize are the same
export async function checkCredentials(username: string, secret: string, transaction: Transaction) {
    // Locked, so many tries at once are counted one by one
    const user = await User.findOne({
        where: { username },
        transaction,
        lock: transaction.LOCK.UPDATE
    })
    if (!user?.isActive) {
        await verifyNobody(secret)
        return wrongCredentials
    }
    const now = new Date()
    if (user.lockedUntil && user.lockedUntil > now) {
        return tooManyAttempts(user.lockedUntil.getTime() - now.getTime())
    }

    // silent: signing in is not a change to the user, so updatedAt stays
    if (!(await verifySecret(secret, user.secretHash))) {
        const attempts = user.failedAttempts + 1
        const lock = attempts >= MAX_ATTEMPTS
        await user.update(
            {
                failedAttempts: lock ? 0 : attempts,
                lockedUntil: lock ? new Date(now.getTime() + LOCK_MS) : null
            },
            { transaction, silent: true }
        )
        return wrongCredentials
    }
    await user.update({ failedAttempts: 0, lockedUntil: null }, { transaction, silent: true })
    return { user }
}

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

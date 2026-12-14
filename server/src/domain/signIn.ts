import { Transaction } from "sequelize"
import User from "../models/User.model"
import { verifyNobody, verifySecret } from "./credentials"
import { apiError } from "./errors"

// Wrong tries in a row a user gets, and how long they wait after the last one. Without it, the
// 10,000 PINs could be tried in minutes; with it, they take days
export const MAX_ATTEMPTS = 5
const LOCK_MS = 5 * 60 * 1000

// The same answer whether the user does not exist, is inactive or the PIN is wrong
const wrongCredentials = { status: 401, error: apiError("wrong_credentials") }
// With the seconds left, for the screen to count them down
const tooManyAttempts = (left: number) => ({
    status: 429,
    error: apiError("too_many_attempts"),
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

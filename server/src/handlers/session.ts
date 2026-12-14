import { CookieOptions, Request, Response } from "express"
import { Op, Transaction } from "sequelize"
import Role from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"
import { hashToken, newToken } from "./credentials"

const COOKIE = "session"
// Longer than a shift, so nobody is sent out halfway, and short enough that a session left
// open does not reach the same shift of the next day
const SESSION_MS = 12 * 60 * 60 * 1000

// Out of reach of the page's scripts, and not sent from other sites. Without `secure`: in the
// plant the app runs over plain HTTP, and the browser would drop it
const cookieOptions: CookieOptions = { httpOnly: true, sameSite: "strict", path: "/api" }

function tokenOf(req: Request) {
    const pairs = (req.headers.cookie ?? "").split(";").map((pair) => pair.trim().split("="))
    return pairs.find(([name]) => name === COOKIE)?.[1]
}

// The user and session of a request, if its cookie has one still valid
export async function sessionOf(req: Request) {
    const token = tokenOf(req)
    if (!token) return null
    return Session.findOne({
        where: { tokenHash: hashToken(token), expiresAt: { [Op.gt]: new Date() } },
        include: [{ model: User, where: { isActive: true }, include: [Role] }]
    })
}

// Opens a session, and closes the one the browser had: changing person leaves nobody else in.
// The expired ones are taken out on the way
export async function openSession(req: Request, userId: number, transaction: Transaction) {
    const now = new Date()
    const previous = tokenOf(req)
    await Session.destroy({
        where: {
            [Op.or]: [
                { expiresAt: { [Op.lte]: now } },
                ...(previous ? [{ tokenHash: hashToken(previous) }] : [])
            ]
        },
        transaction
    })
    const token = newToken()
    await Session.create(
        {
            tokenHash: hashToken(token),
            userId,
            expiresAt: new Date(now.getTime() + SESSION_MS)
        },
        { transaction }
    )
    return token
}

export const sendSession = (res: Response, token: string) =>
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS })

export const clearSession = (res: Response) => res.clearCookie(COOKIE, cookieOptions)

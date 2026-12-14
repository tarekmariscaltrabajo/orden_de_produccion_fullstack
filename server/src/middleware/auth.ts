import { RequestHandler } from "express"
import { sessionOf } from "../handlers/session"

// Who makes each request, if they are signed in. It asks for nothing: the ones below do
export const loadUser: RequestHandler = async (req, res, next) => {
    const session = await sessionOf(req)
    if (session) {
        req.session = session
        req.user = session.user
    }
    next()
}

// Signed in, even with the temporary PIN: enough to pick another one
export const requireSession: RequestHandler = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ errors: [{ msg: "Sign in to continue" }] })
    }
    next()
}

// Signed in and with a PIN of their own
const requireOwnSecret: RequestHandler = (req, res, next) => {
    if (req.user!.mustChangeSecret) {
        return res.status(403).json({ errors: [{ msg: "Choose your own PIN or password first" }] })
    }
    next()
}

const onlyAdmin: RequestHandler = (req, res, next) => {
    if (!req.user!.role!.isAdmin) {
        return res.status(403).json({ errors: [{ msg: "Only an administrator can do this" }] })
    }
    next()
}

export const requireUser = [requireSession, requireOwnSecret]
export const requireAdmin = [...requireUser, onlyAdmin]

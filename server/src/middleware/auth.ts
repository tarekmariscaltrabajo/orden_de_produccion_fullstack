import { RequestHandler } from "express"
import { can, Permission } from "../models/Role.model"
import { sessionOf } from "../domain/session"
import { apiError } from "../domain/errors"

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
        return res.status(401).json({ errors: [apiError("not_signed_in")] })
    }
    next()
}

// Signed in and with a PIN of their own
const requireOwnSecret: RequestHandler = (req, res, next) => {
    if (req.user!.mustChangeSecret) {
        return res.status(403).json({ errors: [apiError("own_secret_needed")] })
    }
    next()
}

const onlyAdmin: RequestHandler = (req, res, next) => {
    if (!req.user!.role!.isAdmin) {
        return res.status(403).json({ errors: [apiError("admin_only")] })
    }
    next()
}

// What their role allows. The role is read again on every request, so a change counts right away
export const requirePermission =
    (permission: Permission): RequestHandler<any> =>
    (req, res, next) => {
        if (!can(req.user!.role!, permission)) {
            return res.status(403).json({ errors: [apiError("permission_denied")] })
        }
        next()
    }

export const requireUser = [requireSession, requireOwnSecret]
export const requireAdmin = [...requireUser, onlyAdmin]

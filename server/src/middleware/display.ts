import { createHash, timingSafeEqual } from "crypto"
import { RequestHandler } from "express"
import Press from "../models/Press.model"
import { apiError } from "../domain/errors"

const digest = (value: string) => createHash("sha256").update(value).digest()

// The press screens hang on the floor with nobody signed in: they show with the key in
// DISPLAY_KEY, sent as ?key=. Without that variable, there are no screens. The key only shows
// them; nothing else of the API opens with it
export const requireDisplayKey: RequestHandler = (req, res, next) => {
    const expected = process.env.DISPLAY_KEY
    if (!expected) {
        return res.status(503).json({ errors: [apiError("screens_off")] })
    }
    const given = typeof req.query.key === "string" ? req.query.key : ""
    // Compared by their hashes, in a time that does not tell how much of it was right
    if (!timingSafeEqual(digest(given), digest(expected))) {
        return res.status(403).json({ errors: [apiError("wrong_screen_key")] })
    }
    next()
}

// The press whose number is in the address, active or not: a screen keeps showing it
export const validatePressNumberExists: RequestHandler<{ number: string }> = async (
    req,
    res,
    next
) => {
    const press = await Press.findOne({ where: { number: req.params.number } })
    if (!press) {
        return res.status(404).json({ errors: [apiError("press_not_found")] })
    }
    req.press = press
    next()
}

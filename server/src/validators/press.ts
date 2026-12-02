import { body, query } from "express-validator"

// The lot of an order carries the press number with 2 digits
export const MAX_PRESS_NUMBER = 99

// Each validator builds new chains: a chain is mutable, so sharing one between
// routes would leak .optional() from one route into the other
const number = () =>
    body("number")
        .exists()
        .withMessage("Number is required")
        .bail()
        .custom((value) => Number.isInteger(value) && value >= 1 && value <= MAX_PRESS_NUMBER)
        .withMessage(`Number must be a whole number from 1 to ${MAX_PRESS_NUMBER}`)

const notes = () =>
    body("notes")
        .optional({ values: "null" })
        .isString()
        .withMessage("Notes must be a string")
        .bail()
        .trim()
        .isLength({ max: 255 })
        .withMessage("Notes must be up to 255 characters")

const isBoolean = (value: unknown) => typeof value === "boolean"

export const createPressValidator = [
    number(),
    notes(),
    body("isActive").optional().custom(isBoolean).withMessage("isActive must be true or false")
]

export const updatePressValidator = [
    number(),
    notes(),
    body("isActive")
        .exists()
        .withMessage("isActive is required")
        .bail()
        .custom(isBoolean)
        .withMessage("isActive must be true or false")
]

export const listPressesValidator = [
    query("includeInactive")
        .optional()
        .isIn(["true", "false"])
        .withMessage("includeInactive must be true or false")
]

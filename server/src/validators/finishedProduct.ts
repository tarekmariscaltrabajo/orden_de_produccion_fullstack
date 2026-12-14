import { body, query } from "express-validator"
import { apiError } from "../domain/errors"
import { plantDay } from "../domain/orderMath"
import { isDay } from "./days"

// More than a plant moves in one movement; the limit keeps a stock inside an integer
export const MAX_MOVEMENT_PIECES = 10_000_000

const isWhole = (min: number, max: number) => (value: unknown) =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max

// The plant's day it happened: today or before, never ahead
const day = () =>
    body("day")
        .exists()
        .withMessage("Day is required")
        .bail()
        .custom(isDay)
        .withMessage("Day must be a date as YYYY-MM-DD")
        .bail()
        .custom((value) => value <= plantDay(new Date()))
        .withMessage(apiError("day_in_future"))

// Text the user types, trimmed: a reference or a reason
const text = (field: string, label: string, max: number) =>
    body(field)
        .exists()
        .withMessage(`${label} is required`)
        .bail()
        .isString()
        .withMessage(`${label} must be a string`)
        .bail()
        .trim()
        .notEmpty()
        .withMessage(`${label} cannot be empty`)
        .bail()
        .isLength({ max })
        .withMessage(`${label} must be up to ${max} characters`)

// Pieces out to a customer: how many, when, and the remisión or factura they left with
export const exitValidator = [
    body("quantity")
        .exists()
        .withMessage("Quantity is required")
        .bail()
        .custom(isWhole(1, MAX_MOVEMENT_PIECES))
        .withMessage(`Quantity must be a whole number from 1 to ${MAX_MOVEMENT_PIECES}`),
    day(),
    text("reference", "Reference", 100)
]

// A correction of the stock, up or down: how many, when, and why
export const adjustmentValidator = [
    body("quantity")
        .exists()
        .withMessage("Quantity is required")
        .bail()
        .custom((value) => isWhole(-MAX_MOVEMENT_PIECES, MAX_MOVEMENT_PIECES)(value) && value !== 0)
        .withMessage(
            `Quantity must be a whole number from -${MAX_MOVEMENT_PIECES} to ${MAX_MOVEMENT_PIECES}, not 0`
        ),
    day(),
    text("reason", "Reason", 255)
]

export const listFinishedProductsValidator = [
    query("search")
        .optional()
        .isString()
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage("Search must be up to 100 characters"),
    query("stock")
        .optional()
        .isIn(["with", "without"])
        .withMessage("Stock must be with or without"),
    query("includeInactive")
        .optional()
        .isIn(["true", "false"])
        .withMessage("includeInactive must be true or false")
]

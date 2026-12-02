import { body, param, query } from "express-validator"
import { ORDER_STATUSES, SHIFTS } from "../models/ProductionOrder.model"
import { dayRange } from "./days"

const MAX_INT = 2147483647

const isWholeNumber = (value: unknown) =>
    Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_INT

// Each validator builds new chains: a chain is mutable, so sharing one between
// routes would leak .optional() from one route into the other

const id = (field: string, label: string) =>
    body(field)
        .exists()
        .withMessage(`${label} is required`)
        .bail()
        .custom(isWholeNumber)
        .withMessage(`${label} must be a valid id`)

const shift = () =>
    body("shift")
        .exists()
        .withMessage("Shift is required")
        .bail()
        .custom((value) => (SHIFTS as readonly unknown[]).includes(value))
        .withMessage("Shift must be 1 or 2")

// The folio on the coil's label, as typed: the form does not know the coil's id
const coilFolio = () =>
    body("coilFolio")
        .exists()
        .withMessage("Coil folio is required")
        .bail()
        .custom(isWholeNumber)
        .withMessage("Coil folio must be a whole number from 1")

const planFields = () => [id("dieId", "Die"), id("pressId", "Press"), shift(), coilFolio()]

export const previewOrderValidator = planFields()

export const createOrderValidator = [
    body("number")
        .exists()
        .withMessage("Number is required")
        .bail()
        .custom(isWholeNumber)
        .withMessage("Number must be a whole number from 1"),
    ...planFields()
]

export const coilForOrderValidator = [
    param("folio")
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("Folio must be a whole number from 1")
        .toInt(),
    query("dieId")
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("Die must be a valid id")
        .toInt()
]

export const coilOptionsValidator = [
    query("search")
        .optional()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .isLength({ max: 50 })
        .withMessage("Search must be up to 50 characters"),
    query("dieId")
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("Die must be a valid id")
        .toInt()
]

export const deactivateOrderValidator = [
    body("reason")
        .exists()
        .withMessage("Reason is required")
        .bail()
        .isString()
        .withMessage("Reason must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Reason cannot be empty")
        .bail()
        .isLength({ max: 255 })
        .withMessage("Reason must be up to 255 characters")
]

export const listOrdersValidator = [
    query("status")
        .optional()
        .isIn(ORDER_STATUSES)
        .withMessage(`Status must be one of: ${ORDER_STATUSES.join(", ")}`),
    query("search")
        .optional()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .isLength({ max: 50 })
        .withMessage("Search must be up to 50 characters"),
    query("pressId")
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("Press must be a valid id")
        .toInt(),
    ...dayRange("dateFrom", "dateTo")
]

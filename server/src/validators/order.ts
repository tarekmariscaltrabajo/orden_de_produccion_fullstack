import { body, param, query } from "express-validator"
import { ORDER_STATUSES, SHIFTS } from "../models/ProductionOrder.model"
import { dayRange } from "./days"
import { isMeasure, MAX_COIL_KG } from "./coil"
import { normalUsername } from "../domain/username"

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

// Why a coil of another material than the die's, and the username and PIN of who authorizes it
// when the person who creates the order cannot. The handler knows from the plan what is missing
const authorization = (
    field: string,
    label: string,
    max: number,
    clean = (value: string) => value.trim()
) =>
    body(field)
        .optional({ values: "null" })
        .isString()
        .withMessage(`${label} must be a string`)
        .bail()
        .customSanitizer(clean)
        .isLength({ max })
        .withMessage(`${label} must be up to ${max} characters`)

export const createOrderValidator = [
    body("number")
        .exists()
        .withMessage("Number is required")
        .bail()
        .custom(isWholeNumber)
        .withMessage("Number must be a whole number from 1"),
    ...planFields(),
    authorization("otherMaterialReason", "Reason", 255),
    authorization("authorizerUsername", "Username", 100, normalUsername),
    // Not trimmed, as at the sign-in: a password can have spaces
    authorization("authorizerSecret", "PIN or password", 200, (value) => value)
]

export const orderNumberValidator = [
    param("number")
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("Number must be a whole number from 1")
        .toInt()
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

// A weight of the closing: over 0, up to the heaviest coil, with the 2 decimals of its column
const isClosingWeight = (value: unknown) => isMeasure(value, 2, MAX_COIL_KG)

// The closing of an order: its tips and tails, if they were weighed, whether its coil's steel
// ran out and, when it did not, the leftover weighed
export const closeOrderValidator = [
    body("tipsAndTailsKg")
        .optional({ values: "null" })
        .custom(isClosingWeight)
        .withMessage(
            `Tips and tails must be a number over 0 up to ${MAX_COIL_KG}, with up to 2 decimals`
        ),
    body("steelFinished")
        .exists()
        .withMessage("Steel finished is required")
        .bail()
        .custom((value) => typeof value === "boolean")
        .withMessage("Steel finished must be true or false"),
    body("leftoverKg").custom((value, { req }) => {
        const finished = req.body?.steelFinished
        const given = value !== undefined && value !== null
        if (finished === true && given) {
            throw new Error("Leftover goes only when the steel is not finished")
        }
        if (finished === false && !given) {
            throw new Error("Leftover is required when the steel is not finished")
        }
        if (finished === false && !isClosingWeight(value)) {
            throw new Error(
                `Leftover must be a number over 0 up to ${MAX_COIL_KG}, with up to 2 decimals`
            )
        }
        return true
    })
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

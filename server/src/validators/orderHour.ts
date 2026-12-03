import { body, param } from "express-validator"
import { SHIFTS } from "../models/ProductionOrder.model"

// An hour of one press gives far less; the limit keeps the totals of an order in an integer
export const MAX_PIECES_PER_HOUR = 1_000_000

const isCount = (value: unknown) =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_PIECES_PER_HOUR

// Each validator builds new chains: a chain is mutable, so sharing one between
// routes would leak .optional() from one route into the other
const count = (field: string, label: string) =>
    body(`parts.*.${field}`)
        .exists()
        .withMessage(`${label} is required`)
        .bail()
        .custom(isCount)
        .withMessage(`${label} must be a whole number from 0 to 1,000,000`)

// A clock hour of the order: when it starts, the shift, and what each part number gave
export const orderHourValidator = [
    body("hour")
        .exists()
        .withMessage("Hour is required")
        .bail()
        .custom((value) => Number.isInteger(value) && value >= 0 && value <= 23)
        .withMessage("Hour must be a whole number from 0 to 23"),
    body("shift")
        .exists()
        .withMessage("Shift is required")
        .bail()
        .custom((value) => (SHIFTS as readonly unknown[]).includes(value))
        .withMessage("Shift must be 1 or 2"),
    body("parts")
        .exists()
        .withMessage("Parts are required")
        .bail()
        .isArray({ min: 1, max: 3 })
        .withMessage("Parts must be a list of the order's part numbers"),
    body("parts.*.orderPartId")
        .exists()
        .withMessage("Each part needs its orderPartId")
        .bail()
        .custom((value) => Number.isInteger(value) && value >= 1 && value <= 2147483647)
        .withMessage("orderPartId must be a valid id"),
    count("pieces", "Pieces"),
    count("scrapPieces", "Scrap pieces")
]

export const hourIdValidator = [
    param("hourId").isInt({ min: 1, max: 2147483647 }).withMessage("Invalid hour ID")
]

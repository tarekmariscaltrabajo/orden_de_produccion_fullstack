import { body, query } from "express-validator"
import { COIL_STATUSES } from "../models/SteelCoil.model"
import { dayRange } from "./days"

const MAX_INT = 2147483647

// Each validator builds new chains: a chain is mutable, so sharing one between
// routes would leak .optional() from one route into the other

const folio = () =>
    body("folio")
        .exists()
        .withMessage("Folio is required")
        .bail()
        .custom((value) => Number.isInteger(value) && value >= 1 && value <= MAX_INT)
        .withMessage("Folio must be a whole number from 1")

const materialId = () =>
    body("materialId")
        .exists()
        .withMessage("Material is required")
        .bail()
        .custom((value) => Number.isInteger(value) && value >= 1 && value <= MAX_INT)
        .withMessage("Material must be a valid id")

// Optional while the coils of before get theirs: null leaves the coil without one
const supplierId = () =>
    body("supplierId")
        .optional({ values: "null" })
        .custom((value) => Number.isInteger(value) && value >= 1 && value <= MAX_INT)
        .withMessage("Supplier must be a valid id")

const text = (field: string, label: string) =>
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
        .isLength({ max: 50 })
        .withMessage(`${label} must be up to 50 characters`)

// A JSON number, not text, above min (or from min when inclusive), up to max,
// with no more decimals than its column keeps
export function isMeasure(
    value: unknown,
    decimals: number,
    max: number,
    min = 0,
    inclusive = false
) {
    if (typeof value !== "number" || !Number.isFinite(value)) return false
    if (inclusive ? value < min : value <= min) return false
    if (value > max) return false
    return Number(value.toFixed(decimals)) === value
}

// The upper limits keep the gross weight inside its column: 3000 × 50 × 6000 mm
// weighs 7065 kg, under the 9999 kg that numeric(14,10) holds. The lower limits keep it
// above 0 once rounded: 10 × 0.1 × 10 mm weighs 0.0000785 kg, so a coil has at most
// about 637 million strokes
const measure = (field: string, label: string, min: number, max: number, decimals: number) =>
    body(field)
        .exists()
        .withMessage(`${label} is required`)
        .bail()
        .custom((value) => isMeasure(value, decimals, max, min, true))
        .withMessage(
            `${label} must be a number from ${min} to ${max}, with up to ${decimals} decimals`
        )

// The heaviest coil the plant takes, in kg
export const MAX_COIL_KG = 50000

const weightKg = () => measure("weightKg", "Weight", 1, MAX_COIL_KG, 2)
const widthMm = () => measure("widthMm", "Width", 10, 3000, 4)
const thicknessMm = () => measure("thicknessMm", "Thickness", 0.1, 50, 4)
const feedMm = () => measure("feedMm", "Feed", 10, 6000, 4)

const scrapPercent = (required: boolean) => {
    const chain = body("scrapPercent")
    if (required) {
        chain.exists().withMessage("Scrap is required").bail()
    } else {
        chain.optional()
    }
    return chain
        .custom((value) => isMeasure(value, 2, 99.99, 0, true))
        .withMessage("Scrap must be a number from 0 to 99.99, with up to 2 decimals")
}

const notes = () =>
    body("notes")
        .optional({ values: "null" })
        .isString()
        .withMessage("Notes must be a string")
        .bail()
        .trim()
        .isLength({ max: 255 })
        .withMessage("Notes must be up to 255 characters")

export const createCoilValidator = [
    folio(),
    materialId(),
    supplierId(),
    text("invoice", "Invoice"),
    text("coilNumber", "Coil number"),
    weightKg(),
    widthMm(),
    thicknessMm(),
    feedMm(),
    scrapPercent(false),
    notes()
]

export const updateCoilValidator = [
    folio(),
    materialId(),
    supplierId(),
    text("invoice", "Invoice"),
    text("coilNumber", "Coil number"),
    weightKg(),
    widthMm(),
    thicknessMm(),
    body("feedMm").not().exists().withMessage("Feed cannot change"),
    scrapPercent(true),
    notes()
]

export const deactivateCoilValidator = [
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

export const listCoilsValidator = [
    query("status")
        .optional()
        .isIn(COIL_STATUSES)
        .withMessage(`Status must be one of: ${COIL_STATUSES.join(", ")}`),
    query("materialId")
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("Material must be a valid id")
        .toInt(),
    query("supplierId")
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("Supplier must be a valid id")
        .toInt(),
    query("search")
        .optional()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .isLength({ max: 50 })
        .withMessage("Search must be up to 50 characters"),
    ...dayRange("registeredFrom", "registeredTo")
]

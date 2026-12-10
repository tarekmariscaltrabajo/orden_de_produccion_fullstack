import { query } from "express-validator"

// What is looked for: a folio, subfolio, lot, order number, invoice or part number
export const searchTraceabilityValidator = [
    query("q")
        .exists()
        .withMessage("Search is required")
        .bail()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Search is required")
        .bail()
        .isLength({ max: 50 })
        .withMessage("Search must be up to 50 characters")
]

export const invoiceTraceabilityValidator = [
    query("invoice")
        .exists()
        .withMessage("Invoice is required")
        .bail()
        .isString()
        .withMessage("Invoice must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Invoice is required")
        .bail()
        .isLength({ max: 50 })
        .withMessage("Invoice must be up to 50 characters")
]

import { body, query } from "express-validator"

// Each validator builds new chains: a chain is mutable, so sharing one between routes would
// leak .optional() from one route into the other

// As it comes on the invoice: any letters, accents and signs too, like "Aceros del Norte,
// S.A. de C.V.". Saved trimmed and with each run of spaces as one
const name = () =>
    body("name")
        .exists()
        .withMessage("Name is required")
        .bail()
        .isString()
        .withMessage("Name must be a string")
        .bail()
        .customSanitizer((value: string) => value.trim().replace(/\s+/g, " "))
        .notEmpty()
        .withMessage("Name is required")
        .bail()
        .isLength({ max: 100 })
        .withMessage("Name must be up to 100 characters")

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

export const createSupplierValidator = [
    name(),
    notes(),
    body("isActive").optional().custom(isBoolean).withMessage("isActive must be true or false")
]

export const updateSupplierValidator = [
    name(),
    notes(),
    body("isActive")
        .exists()
        .withMessage("isActive is required")
        .bail()
        .custom(isBoolean)
        .withMessage("isActive must be true or false")
]

export const listSuppliersValidator = [
    query("includeInactive")
        .optional()
        .isIn(["true", "false"])
        .withMessage("includeInactive must be true or false"),
    query("search")
        .optional()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage("Search must be up to 100 characters")
]

export const lastSupplierValidator = [
    query("materialId")
        .exists()
        .withMessage("Material is required")
        .bail()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage("Material must be a valid id")
        .toInt()
]

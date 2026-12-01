import { body, query } from "express-validator"

// Each validator builds new chains: a chain is mutable, so sharing one between
// routes would leak .optional() from one route into the other
const code = () =>
    body("code")
        .exists()
        .withMessage("Code is required")
        .bail()
        .isString()
        .withMessage("Code must be a string")
        .bail()
        .trim()
        .toUpperCase()
        .notEmpty()
        .withMessage("Code cannot be empty")
        .bail()
        .isLength({ max: 50 })
        .withMessage("Code must be up to 50 characters")

const name = () =>
    body("name")
        .exists()
        .withMessage("Name is required")
        .bail()
        .isString()
        .withMessage("Name must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Name cannot be empty")
        .bail()
        .isLength({ max: 150 })
        .withMessage("Name must be up to 150 characters")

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

export const createPartNumberValidator = [
    code(),
    name(),
    notes(),
    body("isActive").optional().custom(isBoolean).withMessage("isActive must be true or false")
]

export const updatePartNumberValidator = [
    code(),
    name(),
    notes(),
    body("isActive")
        .exists()
        .withMessage("isActive is required")
        .bail()
        .custom(isBoolean)
        .withMessage("isActive must be true or false")
]

export const listPartNumbersValidator = [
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
        .isLength({ max: 50 })
        .withMessage("Search must be up to 50 characters")
]

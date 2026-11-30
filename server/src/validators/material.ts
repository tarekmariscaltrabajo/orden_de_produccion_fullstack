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

const description = () =>
    body("description")
        .optional({ values: "null" })
        .isString()
        .withMessage("Description must be a string")
        .bail()
        .trim()
        .isLength({ max: 255 })
        .withMessage("Description must be up to 255 characters")

const isBoolean = (value: unknown) => typeof value === "boolean"

export const createMaterialValidator = [
    code(),
    description(),
    body("isActive").optional().custom(isBoolean).withMessage("isActive must be true or false")
]

export const updateMaterialValidator = [
    code(),
    description(),
    body("isActive")
        .exists()
        .withMessage("isActive is required")
        .bail()
        .custom(isBoolean)
        .withMessage("isActive must be true or false")
]

export const listMaterialsValidator = [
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

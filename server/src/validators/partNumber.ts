import { body, query } from "express-validator"
import { PART_POSITIONS } from "../models/PartNumber.model"

const MAX_INT = 2147483647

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

// The die is optional for now: the part numbers saved before the dies catalog have none.
// A die and a position go together, or neither does
const dieId = () =>
    body("dieId")
        .optional({ values: "null" })
        .custom((value) => Number.isInteger(value) && value >= 1 && value <= MAX_INT)
        .withMessage("Die must be a valid id")

// Two chains: optional() skips a whole chain, and the pair must be checked even without a position
const position = () => [
    body("position").custom((value, { req }) => {
        const hasDie = req.body.dieId !== undefined && req.body.dieId !== null
        const hasPosition = value !== undefined && value !== null
        if (hasDie && !hasPosition) throw new Error("Position is required with a die")
        if (!hasDie && hasPosition) throw new Error("Position needs a die")
        return true
    }),
    body("position")
        .optional({ values: "null" })
        .isIn(PART_POSITIONS)
        .withMessage("Position must be left, right or center")
]

const isBoolean = (value: unknown) => typeof value === "boolean"

export const createPartNumberValidator = [
    code(),
    name(),
    notes(),
    dieId(),
    ...position(),
    body("isActive").optional().custom(isBoolean).withMessage("isActive must be true or false")
]

export const updatePartNumberValidator = [
    code(),
    name(),
    notes(),
    dieId(),
    ...position(),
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

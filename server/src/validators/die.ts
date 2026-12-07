import { body, query } from "express-validator"
import { DIE_KINDS } from "../models/Die.model"

// The pieces per stroke a C die can make, for now: C1, C2 and C4
export const PIECES_PER_STROKE = [1, 2, 4]
export const MAX_SPEED_GPM = 2000

// Each validator builds new chains: a chain is mutable, so sharing one between
// routes would leak .optional() from one route into the other
const name = () =>
    body("name")
        .exists()
        .withMessage("Name is required")
        .bail()
        .isString()
        .withMessage("Name must be a string")
        .bail()
        .trim()
        .toUpperCase()
        .notEmpty()
        .withMessage("Name cannot be empty")
        .bail()
        .isLength({ max: 80 })
        .withMessage("Name must be up to 80 characters")

const kind = () =>
    body("kind")
        .exists()
        .withMessage("Kind is required")
        .bail()
        .isIn(DIE_KINDS)
        .withMessage("Kind must be LR or C")

const isWholeNumber = (min: number, max: number) => (value: unknown) =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max

// An LR die makes one left and one right piece. LR4 (two of each) is left for later
const piecesPerStroke = () =>
    body("piecesPerStroke")
        .exists()
        .withMessage("Pieces per stroke is required")
        .bail()
        .custom((value) => PIECES_PER_STROKE.includes(value))
        .withMessage("Pieces per stroke must be 1, 2 or 4")
        .bail()
        .custom((value, { req }) => req.body.kind !== "LR" || value === 1)
        .withMessage("An LR die makes 1 piece per stroke of each side")

const speedGpm = () =>
    body("speedGpm")
        .optional({ values: "null" })
        .custom(isWholeNumber(1, MAX_SPEED_GPM))
        .withMessage(`Speed must be a whole number from 1 to ${MAX_SPEED_GPM}`)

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

// The presses the die can run on, by id. Optional: the dies of before have none yet
const pressIds = () =>
    body("pressIds")
        .optional()
        .isArray({ max: 99 })
        .withMessage("pressIds must be a list of up to 99 press ids")
        .bail()
        .custom((ids: unknown[]) =>
            ids.every(
                (id) => Number.isInteger(id) && (id as number) >= 1 && (id as number) <= 2147483647
            )
        )
        .withMessage("Each press id must be a whole number")
        .bail()
        .custom((ids: number[]) => new Set(ids).size === ids.length)
        .withMessage("pressIds cannot repeat a press")

export const createDieValidator = [
    name(),
    kind(),
    piecesPerStroke(),
    speedGpm(),
    notes(),
    pressIds(),
    body("isActive").optional().custom(isBoolean).withMessage("isActive must be true or false")
]

export const updateDieValidator = [
    name(),
    kind(),
    piecesPerStroke(),
    speedGpm(),
    notes(),
    pressIds(),
    body("isActive")
        .exists()
        .withMessage("isActive is required")
        .bail()
        .custom(isBoolean)
        .withMessage("isActive must be true or false")
]

export const listDiesValidator = [
    query("includeInactive")
        .optional()
        .isIn(["true", "false"])
        .withMessage("includeInactive must be true or false"),
    query("inRepair")
        .optional()
        .isIn(["true", "false"])
        .withMessage("inRepair must be true or false"),
    query("search")
        .optional()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .isLength({ max: 80 })
        .withMessage("Search must be up to 80 characters")
]

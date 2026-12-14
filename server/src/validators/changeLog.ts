import { query } from "express-validator"
import { CHANGE_ENTITIES } from "../models/ChangeLog.model"
import { dayRange } from "./days"

const MAX_INT = 2147483647

export const listChangesValidator = [
    query("search")
        .optional()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage("Search must be up to 100 characters"),
    query("userId")
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage("User must be a valid id")
        .toInt(),
    query("entity")
        .optional()
        .isIn(CHANGE_ENTITIES)
        .withMessage(`Entity must be one of: ${CHANGE_ENTITIES.join(", ")}`),
    ...dayRange("dateFrom", "dateTo")
]

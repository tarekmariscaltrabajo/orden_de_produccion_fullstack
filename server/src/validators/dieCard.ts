import { body } from "express-validator"
import { MAX_MAINTENANCE_FOLIO } from "../models/DieCard.model"
import { pastDay } from "./days"

// Text the user types, trimmed: what is wrong, or what was repaired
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
        .isLength({ max: 255 })
        .withMessage(`${label} must be up to 255 characters`)

// A die sent to repair from the catalog, with no order: when, what is wrong and the
// maintenance folio if there is one. The folio is numbers today; letters go too for now
export const repairDieValidator = [
    pastDay(),
    text("reason", "Reason"),
    body("maintenanceFolio")
        .optional({ values: "null" })
        .isString()
        .withMessage("Maintenance folio must be a string")
        .bail()
        .trim()
        .isLength({ max: MAX_MAINTENANCE_FOLIO })
        .withMessage(`Maintenance folio must be up to ${MAX_MAINTENANCE_FOLIO} characters`)
]

// A die back from repair: when, and what was repaired
export const releaseDieValidator = [pastDay(), text("reason", "Reason")]

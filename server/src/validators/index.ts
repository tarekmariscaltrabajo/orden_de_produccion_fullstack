import { param } from "express-validator"

export const idValidator = [
    param("id").isInt({ min: 1, max: 2147483647 }).withMessage("Invalid ID")
]

import { body, query } from "express-validator"
import { plantDay } from "../handlers/orderMath"

// A calendar day, YYYY-MM-DD, that exists
export const isDay = (value: unknown) =>
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)

// The plant's day something happened, in the body: today or before, never ahead
export const pastDay = (field = "day") =>
    body(field)
        .exists()
        .withMessage("Day is required")
        .bail()
        .custom(isDay)
        .withMessage("Day must be a date as YYYY-MM-DD")
        .bail()
        .custom((value) => value <= plantDay(new Date()))
        .withMessage("Day cannot be in the future")

const day = (field: string) =>
    query(field).optional().custom(isDay).withMessage(`${field} must be a date as YYYY-MM-DD`)

// Two optional days of a filter, both included. The last one cannot come before the first
export const dayRange = (from: string, to: string) => [
    day(from),
    day(to)
        .bail()
        .custom((value, { req }) => {
            const first = req.query?.[from]
            return !isDay(first) || first <= value
        })
        .withMessage(`${to} cannot be before ${from}`)
]

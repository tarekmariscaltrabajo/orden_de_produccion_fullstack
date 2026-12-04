import { query } from "express-validator"
import { SORT_DIRECTIONS } from "../handlers/sort"

// The column a list is sorted by, one of its own, and which way. Without a column, the list
// keeps its usual order
export const sortValidation = (columns: readonly string[]) => [
    query("sort")
        .optional()
        .isIn(columns)
        .withMessage(`Sort must be one of: ${columns.join(", ")}`),
    query("direction")
        .optional()
        .isIn(SORT_DIRECTIONS)
        .withMessage(`Direction must be one of: ${SORT_DIRECTIONS.join(", ")}`)
]

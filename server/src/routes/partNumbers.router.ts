import { Router } from "express"
import {
    createPartNumber,
    getPartNumberById,
    getPartNumbers,
    updatePartNumber,
    partNumberSorts
} from "../handlers/partNumber"
import { handleInputErrors, validatePartNumberExists } from "../middleware"
import { requirePermission } from "../middleware/auth"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"
import {
    createPartNumberValidator,
    listPartNumbersValidator,
    updatePartNumberValidator
} from "../validators/partNumber"

const router = Router()

router.get(
    "/",
    paginationValidation,
    listPartNumbersValidator,
    sortValidation(Object.keys(partNumberSorts)),
    handleInputErrors,
    getPartNumbers
)

router.get("/:id", idValidator, handleInputErrors, validatePartNumberExists, getPartNumberById)

router.post(
    "/",
    requirePermission("manage_catalogs"),
    createPartNumberValidator,
    handleInputErrors,
    createPartNumber
)

router.put(
    "/:id",
    requirePermission("manage_catalogs"),
    idValidator,
    updatePartNumberValidator,
    handleInputErrors,
    validatePartNumberExists,
    updatePartNumber
)

export default router

import { Router } from "express"
import {
    createAdjustment,
    createExit,
    finishedProductSorts,
    getFinishedProduct,
    getFinishedProducts
} from "../handlers/finishedProduct"
import { handleInputErrors, validatePartNumberExists } from "../middleware"
import { requirePermission } from "../middleware/auth"
import { idValidator } from "../validators"
import {
    adjustmentValidator,
    exitValidator,
    listFinishedProductsValidator
} from "../validators/finishedProduct"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"

// The finished product (PT) of each part number: its stock and its movements, by the part
// number's id
const router = Router()

router.get(
    "/",
    paginationValidation,
    listFinishedProductsValidator,
    sortValidation(Object.keys(finishedProductSorts)),
    handleInputErrors,
    getFinishedProducts
)

router.get("/:id", idValidator, handleInputErrors, validatePartNumberExists, getFinishedProduct)

// Pieces out to a customer, and corrections of the stock. Movements are never edited
router.post(
    "/:id/exits",
    requirePermission("record_exits"),
    idValidator,
    exitValidator,
    handleInputErrors,
    validatePartNumberExists,
    createExit
)

router.post(
    "/:id/adjustments",
    requirePermission("adjust_stock"),
    idValidator,
    adjustmentValidator,
    handleInputErrors,
    validatePartNumberExists,
    createAdjustment
)

export default router

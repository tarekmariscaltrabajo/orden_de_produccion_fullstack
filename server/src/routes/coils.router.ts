import { Router } from "express"
import {
    createCoil,
    deactivateCoil,
    getCoilById,
    getCoils,
    reactivateCoil,
    updateCoil,
    coilSorts
} from "../handlers/coil"
import { handleInputErrors, validateCoilExists } from "../middleware"
import { requirePermission } from "../middleware/auth"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"
import {
    createCoilValidator,
    deactivateCoilValidator,
    listCoilsValidator,
    updateCoilValidator
} from "../validators/coil"

const router = Router()

router.get(
    "/",
    paginationValidation,
    listCoilsValidator,
    sortValidation(Object.keys(coilSorts)),
    handleInputErrors,
    getCoils
)

router.get("/:id", idValidator, handleInputErrors, validateCoilExists, getCoilById)

router.post(
    "/",
    requirePermission("manage_coils"),
    createCoilValidator,
    handleInputErrors,
    createCoil
)

router.put(
    "/:id",
    requirePermission("manage_coils"),
    idValidator,
    updateCoilValidator,
    handleInputErrors,
    validateCoilExists,
    updateCoil
)

router.patch(
    "/:id/deactivate",
    requirePermission("deactivate"),
    idValidator,
    deactivateCoilValidator,
    handleInputErrors,
    validateCoilExists,
    deactivateCoil
)

router.patch(
    "/:id/reactivate",
    requirePermission("deactivate"),
    idValidator,
    handleInputErrors,
    validateCoilExists,
    reactivateCoil
)

export default router

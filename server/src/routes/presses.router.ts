import { Router } from "express"
import { createPress, getPressById, getPresses, updatePress } from "../handlers/press"
import { handleInputErrors, validatePressExists } from "../middleware"
import { requirePermission } from "../middleware/auth"
import { idValidator } from "../validators"
import {
    createPressValidator,
    listPressesValidator,
    updatePressValidator
} from "../validators/press"

const router = Router()

router.get("/", listPressesValidator, handleInputErrors, getPresses)

router.get("/:id", idValidator, handleInputErrors, validatePressExists, getPressById)

router.post(
    "/",
    requirePermission("manage_catalogs"),
    createPressValidator,
    handleInputErrors,
    createPress
)

router.put(
    "/:id",
    requirePermission("manage_catalogs"),
    idValidator,
    updatePressValidator,
    handleInputErrors,
    validatePressExists,
    updatePress
)

export default router

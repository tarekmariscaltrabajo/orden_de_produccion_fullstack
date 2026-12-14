import { Router } from "express"
import {
    createMaterial,
    getMaterialById,
    getMaterials,
    updateMaterial,
    materialSorts
} from "../handlers/material"
import { handleInputErrors, validateMaterialExists } from "../middleware"
import { requirePermission } from "../middleware/auth"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"
import {
    createMaterialValidator,
    listMaterialsValidator,
    updateMaterialValidator
} from "../validators/material"

const router = Router()

router.get(
    "/",
    paginationValidation,
    listMaterialsValidator,
    sortValidation(Object.keys(materialSorts)),
    handleInputErrors,
    getMaterials
)

router.get("/:id", idValidator, handleInputErrors, validateMaterialExists, getMaterialById)

router.post(
    "/",
    requirePermission("manage_catalogs"),
    createMaterialValidator,
    handleInputErrors,
    createMaterial
)

router.put(
    "/:id",
    requirePermission("manage_catalogs"),
    idValidator,
    updateMaterialValidator,
    handleInputErrors,
    validateMaterialExists,
    updateMaterial
)

export default router

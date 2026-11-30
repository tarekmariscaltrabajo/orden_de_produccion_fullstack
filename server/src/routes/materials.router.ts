import { Router } from "express"
import { createMaterial, getMaterialById, getMaterials, updateMaterial } from "../handlers/material"
import { handleInputErrors, validateMaterialExists } from "../middleware"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import {
    createMaterialValidator,
    listMaterialsValidator,
    updateMaterialValidator
} from "../validators/material"

const router = Router()

router.get("/", paginationValidation, listMaterialsValidator, handleInputErrors, getMaterials)

router.get("/:id", idValidator, handleInputErrors, validateMaterialExists, getMaterialById)

router.post("/", createMaterialValidator, handleInputErrors, createMaterial)

router.put(
    "/:id",
    idValidator,
    updateMaterialValidator,
    handleInputErrors,
    validateMaterialExists,
    updateMaterial
)

export default router

import { Router } from "express"
import {
    createPartNumber,
    getPartNumberById,
    getPartNumbers,
    updatePartNumber
} from "../handlers/partNumber"
import { handleInputErrors, validatePartNumberExists } from "../middleware"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import {
    createPartNumberValidator,
    listPartNumbersValidator,
    updatePartNumberValidator
} from "../validators/partNumber"

const router = Router()

router.get("/", paginationValidation, listPartNumbersValidator, handleInputErrors, getPartNumbers)

router.get("/:id", idValidator, handleInputErrors, validatePartNumberExists, getPartNumberById)

router.post("/", createPartNumberValidator, handleInputErrors, createPartNumber)

router.put(
    "/:id",
    idValidator,
    updatePartNumberValidator,
    handleInputErrors,
    validatePartNumberExists,
    updatePartNumber
)

export default router

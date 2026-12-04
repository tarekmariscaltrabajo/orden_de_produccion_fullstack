import { Router } from "express"
import {
    createPartNumber,
    getPartNumberById,
    getPartNumbers,
    updatePartNumber,
    partNumberSorts
} from "../handlers/partNumber"
import { handleInputErrors, validatePartNumberExists } from "../middleware"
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

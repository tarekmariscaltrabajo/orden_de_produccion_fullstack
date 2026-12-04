import { Router } from "express"
import { createDie, getDieById, getDies, updateDie, dieSorts } from "../handlers/die"
import { handleInputErrors, validateDieExists } from "../middleware"
import { idValidator } from "../validators"
import { createDieValidator, listDiesValidator, updateDieValidator } from "../validators/die"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"

const router = Router()

router.get(
    "/",
    paginationValidation,
    listDiesValidator,
    sortValidation(Object.keys(dieSorts)),
    handleInputErrors,
    getDies
)

router.get("/:id", idValidator, handleInputErrors, validateDieExists, getDieById)

router.post("/", createDieValidator, handleInputErrors, createDie)

router.put("/:id", idValidator, updateDieValidator, handleInputErrors, validateDieExists, updateDie)

export default router

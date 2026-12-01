import { Router } from "express"
import { createDie, getDieById, getDies, updateDie } from "../handlers/die"
import { handleInputErrors, validateDieExists } from "../middleware"
import { idValidator } from "../validators"
import { createDieValidator, listDiesValidator, updateDieValidator } from "../validators/die"
import { paginationValidation } from "../validators/pagination"

const router = Router()

router.get("/", paginationValidation, listDiesValidator, handleInputErrors, getDies)

router.get("/:id", idValidator, handleInputErrors, validateDieExists, getDieById)

router.post("/", createDieValidator, handleInputErrors, createDie)

router.put("/:id", idValidator, updateDieValidator, handleInputErrors, validateDieExists, updateDie)

export default router

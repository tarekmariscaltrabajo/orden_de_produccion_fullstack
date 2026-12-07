import { Router } from "express"
import { createDie, getDieById, getDies, updateDie, dieSorts } from "../handlers/die"
import { getDieCards, releaseDie, sendDieToRepair } from "../handlers/dieCard"
import { handleInputErrors, validateDieExists } from "../middleware"
import { idValidator } from "../validators"
import { createDieValidator, listDiesValidator, updateDieValidator } from "../validators/die"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"
import { releaseDieValidator, repairDieValidator } from "../validators/dieCard"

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

// Its history of cards, and the way in and out of repair outside an order's closing
router.get("/:id/cards", idValidator, handleInputErrors, validateDieExists, getDieCards)

router.post(
    "/:id/repair",
    idValidator,
    repairDieValidator,
    handleInputErrors,
    validateDieExists,
    sendDieToRepair
)

router.post(
    "/:id/release",
    idValidator,
    releaseDieValidator,
    handleInputErrors,
    validateDieExists,
    releaseDie
)

export default router

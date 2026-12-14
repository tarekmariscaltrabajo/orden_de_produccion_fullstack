import { Router } from "express"
import {
    createUser,
    getUserById,
    getUsers,
    resetSecret,
    updateUser,
    userSorts
} from "../handlers/user"
import { handleInputErrors, validateUserExists } from "../middleware"
import { requireAdmin } from "../middleware/auth"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"
import { createUserValidator, listUsersValidator, updateUserValidator } from "../validators/user"

// Only for administrators, all of it
const router = Router()
router.use(requireAdmin)

router.get(
    "/",
    paginationValidation,
    listUsersValidator,
    sortValidation(Object.keys(userSorts)),
    handleInputErrors,
    getUsers
)

router.get("/:id", idValidator, handleInputErrors, validateUserExists, getUserById)

router.post("/", createUserValidator, handleInputErrors, createUser)

router.put(
    "/:id",
    idValidator,
    updateUserValidator,
    handleInputErrors,
    validateUserExists,
    updateUser
)

router.patch("/:id/reset-secret", idValidator, handleInputErrors, validateUserExists, resetSecret)

export default router

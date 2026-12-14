import { Router } from "express"
import { createRole, getRoleById, getRoles, updateRole } from "../handlers/role"
import { handleInputErrors, validateRoleExists } from "../middleware"
import { requireAdmin } from "../middleware/auth"
import { idValidator } from "../validators"
import { createRoleValidator, listRolesValidator, updateRoleValidator } from "../validators/role"

// Only for administrators, all of it: nobody else can give themselves more permissions
const router = Router()
router.use(requireAdmin)

router.get("/", listRolesValidator, handleInputErrors, getRoles)

router.get("/:id", idValidator, handleInputErrors, validateRoleExists, getRoleById)

router.post("/", createRoleValidator, handleInputErrors, createRole)

router.put(
    "/:id",
    idValidator,
    updateRoleValidator,
    handleInputErrors,
    validateRoleExists,
    updateRole
)

export default router

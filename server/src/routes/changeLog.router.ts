import { Router } from "express"
import { getChanges } from "../handlers/changeLog"
import { handleInputErrors } from "../middleware"
import { requireAdmin } from "../middleware/auth"
import { listChangesValidator } from "../validators/changeLog"
import { paginationValidation } from "../validators/pagination"

// Only for administrators, and only to read: no route edits or deletes a change
const router = Router()
router.use(requireAdmin)

router.get("/", paginationValidation, listChangesValidator, handleInputErrors, getChanges)

export default router

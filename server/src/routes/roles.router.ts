import { Router } from "express"
import { getRoles } from "../handlers/user"
import { requireAdmin } from "../middleware/auth"

const router = Router()

router.get("/", requireAdmin, getRoles)

export default router

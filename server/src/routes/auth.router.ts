import { Router } from "express"
import { chooseSecret, getMe, login, logout } from "../handlers/auth"
import { handleInputErrors } from "../middleware"
import { requireSession } from "../middleware/auth"
import { chooseSecretValidator, loginValidator } from "../validators/user"

// Who is using the app
const router = Router()

router.post("/login", loginValidator, handleInputErrors, login)

router.post("/logout", logout)

router.get("/me", requireSession, getMe)

// The PIN or password of whoever is in, when they came in with a temporary one
router.put("/secret", requireSession, chooseSecretValidator, handleInputErrors, chooseSecret)

export default router

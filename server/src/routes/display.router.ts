import { Router } from "express"
import { param } from "express-validator"
import { getPressDisplay, streamPressDisplay } from "../handlers/display"
import { handleInputErrors } from "../middleware"
import { requireDisplayKey, validatePressNumberExists } from "../middleware/display"
import { MAX_PRESS_NUMBER } from "../validators/press"

// The screen of each press, for whoever has the screens' key: no session needed
const router = Router()

const pressNumberValidator = [
    param("number")
        .isInt({ min: 1, max: MAX_PRESS_NUMBER })
        .withMessage(`Number must be a whole number from 1 to ${MAX_PRESS_NUMBER}`)
]

router.use(requireDisplayKey)

router.get(
    "/presses/:number",
    pressNumberValidator,
    handleInputErrors,
    validatePressNumberExists,
    getPressDisplay
)

router.get(
    "/presses/:number/events",
    pressNumberValidator,
    handleInputErrors,
    validatePressNumberExists,
    streamPressDisplay
)

export default router

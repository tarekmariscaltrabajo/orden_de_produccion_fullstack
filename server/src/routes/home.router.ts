import { Router } from "express"
import { getHome } from "../handlers/home"

// What the home page shows, in one call
const router = Router()

router.get("/", getHome)

export default router

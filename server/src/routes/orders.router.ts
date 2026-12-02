import { Router } from "express"
import {
    createOrder,
    deactivateOrder,
    getCoilForOrder,
    getOrderById,
    getOrders,
    previewOrder
} from "../handlers/order"
import { handleInputErrors, validateOrderExists } from "../middleware"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import {
    coilForOrderValidator,
    createOrderValidator,
    deactivateOrderValidator,
    listOrdersValidator,
    previewOrderValidator
} from "../validators/order"

const router = Router()

router.get("/", paginationValidation, listOrdersValidator, handleInputErrors, getOrders)

router.get("/coil/:folio", coilForOrderValidator, handleInputErrors, getCoilForOrder)

router.post("/preview", previewOrderValidator, handleInputErrors, previewOrder)

router.get("/:id", idValidator, handleInputErrors, validateOrderExists, getOrderById)

router.post("/", createOrderValidator, handleInputErrors, createOrder)

router.patch(
    "/:id/deactivate",
    idValidator,
    deactivateOrderValidator,
    handleInputErrors,
    validateOrderExists,
    deactivateOrder
)

export default router

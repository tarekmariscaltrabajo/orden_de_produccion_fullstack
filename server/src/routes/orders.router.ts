import { Router } from "express"
import {
    closeOrder,
    createOrder,
    deactivateOrder,
    getCoilForOrder,
    getCoilOptions,
    getOrderById,
    getOrderByNumber,
    getOrders,
    previewOrder,
    orderSorts
} from "../handlers/order"
import { createOrderHour, deleteOrderHour, updateOrderHour } from "../handlers/orderHour"
import { handleInputErrors, validateOrderExists, validateOrderHourExists } from "../middleware"
import { hourIdValidator, orderHourValidator } from "../validators/orderHour"
import { requirePermission } from "../middleware/auth"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"
import {
    closeOrderValidator,
    coilForOrderValidator,
    coilOptionsValidator,
    createOrderValidator,
    deactivateOrderValidator,
    listOrdersValidator,
    orderNumberValidator,
    previewOrderValidator
} from "../validators/order"

const router = Router()

router.get(
    "/",
    paginationValidation,
    listOrdersValidator,
    sortValidation(Object.keys(orderSorts)),
    handleInputErrors,
    getOrders
)

// Whether a number is taken, while the form is typed
router.get("/number/:number", orderNumberValidator, handleInputErrors, getOrderByNumber)

router.get("/coils", coilOptionsValidator, handleInputErrors, getCoilOptions)

router.get("/coil/:folio", coilForOrderValidator, handleInputErrors, getCoilForOrder)

router.post("/preview", previewOrderValidator, handleInputErrors, previewOrder)

router.get("/:id", idValidator, handleInputErrors, validateOrderExists, getOrderById)

router.post(
    "/",
    requirePermission("manage_orders"),
    createOrderValidator,
    handleInputErrors,
    createOrder
)

router.patch(
    "/:id/deactivate",
    requirePermission("deactivate"),
    idValidator,
    deactivateOrderValidator,
    handleInputErrors,
    validateOrderExists,
    deactivateOrder
)

// Closes an open order with at least one hour: its tips and tails, whether the steel ran out
// and, if not, the leftover weighed
router.patch(
    "/:id/close",
    requirePermission("manage_orders"),
    idValidator,
    closeOrderValidator,
    handleInputErrors,
    validateOrderExists,
    closeOrder
)

// The hours of an order: captured, corrected or taken out while the order is open
router.post(
    "/:id/hours",
    requirePermission("capture_hours"),
    idValidator,
    orderHourValidator,
    handleInputErrors,
    validateOrderExists,
    createOrderHour
)

router.put(
    "/:id/hours/:hourId",
    requirePermission("capture_hours"),
    idValidator,
    hourIdValidator,
    orderHourValidator,
    handleInputErrors,
    validateOrderExists,
    validateOrderHourExists,
    updateOrderHour
)

router.delete(
    "/:id/hours/:hourId",
    requirePermission("capture_hours"),
    idValidator,
    hourIdValidator,
    handleInputErrors,
    validateOrderExists,
    validateOrderHourExists,
    deleteOrderHour
)

export default router

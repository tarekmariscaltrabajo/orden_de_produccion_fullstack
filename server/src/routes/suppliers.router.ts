import { Router } from "express"
import {
    createSupplier,
    getLastSupplierOfMaterial,
    getSupplierById,
    getSuppliers,
    supplierSorts,
    updateSupplier
} from "../handlers/supplier"
import { handleInputErrors, validateSupplierExists } from "../middleware"
import { requirePermission } from "../middleware/auth"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import { sortValidation } from "../validators/sort"
import {
    createSupplierValidator,
    lastSupplierValidator,
    listSuppliersValidator,
    updateSupplierValidator
} from "../validators/supplier"

const router = Router()

router.get(
    "/",
    paginationValidation,
    listSuppliersValidator,
    sortValidation(Object.keys(supplierSorts)),
    handleInputErrors,
    getSuppliers
)

router.get("/last", lastSupplierValidator, handleInputErrors, getLastSupplierOfMaterial)

router.get("/:id", idValidator, handleInputErrors, validateSupplierExists, getSupplierById)

router.post(
    "/",
    requirePermission("manage_catalogs"),
    createSupplierValidator,
    handleInputErrors,
    createSupplier
)

router.put(
    "/:id",
    requirePermission("manage_catalogs"),
    idValidator,
    updateSupplierValidator,
    handleInputErrors,
    validateSupplierExists,
    updateSupplier
)

export default router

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

router.post("/", createSupplierValidator, handleInputErrors, createSupplier)

router.put(
    "/:id",
    idValidator,
    updateSupplierValidator,
    handleInputErrors,
    validateSupplierExists,
    updateSupplier
)

export default router

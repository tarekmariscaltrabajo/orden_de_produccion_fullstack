import { Router } from "express"
import {
    getCoilTrace,
    getInvoiceTrace,
    getOrderTrace,
    getPartNumberTrace,
    searchTraceability,
    suggestTraceability
} from "../handlers/traceability"
import { handleInputErrors, validatePartNumberExists } from "../middleware"
import { idValidator } from "../validators"
import { paginationValidation } from "../validators/pagination"
import {
    invoiceTraceabilityValidator,
    searchTraceabilityValidator
} from "../validators/traceability"

// Only reads: from the steel to the finished product
const router = Router()

router.get("/search", searchTraceabilityValidator, handleInputErrors, searchTraceability)

router.get("/suggest", searchTraceabilityValidator, handleInputErrors, suggestTraceability)

router.get("/orders/:id", idValidator, handleInputErrors, getOrderTrace)

router.get("/coils/:id", idValidator, handleInputErrors, getCoilTrace)

router.get(
    "/part-numbers/:id",
    idValidator,
    paginationValidation,
    handleInputErrors,
    validatePartNumberExists,
    getPartNumberTrace
)

router.get("/invoices", invoiceTraceabilityValidator, handleInputErrors, getInvoiceTrace)

export default router

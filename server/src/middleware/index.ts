import { ErrorRequestHandler, RequestHandler } from "express"
import { validationResult } from "express-validator"
import { UniqueConstraintError } from "sequelize"
import { ApiError, apiError } from "../domain/errors"
import Material from "../models/Material.model"
import Supplier from "../models/Supplier.model"
import SteelCoil, { materialInclude, supplierInclude } from "../models/SteelCoil.model"
import PartNumber from "../models/PartNumber.model"
import Die from "../models/Die.model"
import Press, { pressOrderCount } from "../models/Press.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import Role from "../models/Role.model"
import User from "../models/User.model"
import {
    dieInclude,
    dieMaterialInclude,
    diesInclude,
    materialDieInclude,
    orderDetailIncludes,
    partNumbersInclude,
    pressesInclude
} from "../models/includes"

// What a validator says: only a text, or an error with a code of its own
const invalid = (message: string | ApiError): ApiError =>
    typeof message === "string" ? { ...apiError("invalid_value"), msg: message } : message

export const handleInputErrors: RequestHandler = (req, res, next) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({
            errors: errors.array().map((error) => ({
                ...invalid(error.msg),
                path: error.type === "field" ? error.path : undefined
            }))
        })
    }
    next()
}

// The field of each unique constraint, by constraint name. Sequelize reads the field from
// the PostgreSQL message, which fails when PostgreSQL answers in another language
const uniqueConstraints: Record<string, ApiError> = {
    materials_code_key: apiError("code_taken", "code"),
    suppliers_name_key: apiError("name_taken", "name"),
    steel_coils_folio_key: apiError("folio_taken", "folio"),
    part_numbers_code_key: apiError("code_taken", "code"),
    dies_name_key: apiError("name_taken", "name"),
    dies_materialId_key: apiError("material_of_another_die", "materialId"),
    roles_name_key: apiError("name_taken", "name"),
    users_username_key: apiError("username_taken", "username"),
    presses_number_key: apiError("number_taken", "number"),
    part_numbers_dieId_position_key: apiError("position_taken", "position"),
    production_orders_number_key: apiError("number_taken", "number"),
    production_order_hours_orderId_hour_key: apiError("hour_taken", "hour")
}

export const handleErrors: ErrorRequestHandler = (err, req, res, next) => {
    if (err instanceof UniqueConstraintError) {
        const constraint = (err.parent as { constraint?: string }).constraint ?? ""
        const error = uniqueConstraints[constraint] ?? apiError("value_taken")
        return res.status(409).json({ errors: [error] })
    }

    const status = err.status || 500
    if (status === 500) console.error(err)
    const error =
        status === 500
            ? apiError("internal_error")
            : { ...apiError("bad_request"), msg: err.message }

    res.status(status).json({ errors: [error] })
}

export const notFound: RequestHandler = (req, res) => {
    res.status(404).json({ errors: [apiError("route_not_found")] })
}

export const validateMaterialExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const material = await Material.findByPk(req.params.id, { include: [materialDieInclude] })
    if (!material) {
        return res.status(404).json({ errors: [apiError("material_not_found")] })
    }
    req.material = material
    next()
}

export const validateSupplierExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const supplier = await Supplier.findByPk(req.params.id)
    if (!supplier) {
        return res.status(404).json({ errors: [apiError("supplier_not_found")] })
    }
    req.supplier = supplier
    next()
}

export const validateUserExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const user = await User.findByPk(req.params.id, { include: [Role] })
    if (!user) {
        return res.status(404).json({ errors: [apiError("user_not_found")] })
    }
    req.targetUser = user
    next()
}

export const validateRoleExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const role = await Role.findByPk(req.params.id)
    if (!role) {
        return res.status(404).json({ errors: [apiError("role_not_found")] })
    }
    req.role = role
    next()
}

export const validateCoilExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const coil = await SteelCoil.findByPk(req.params.id, {
        include: [materialInclude, supplierInclude]
    })
    if (!coil) {
        return res.status(404).json({ errors: [apiError("coil_not_found")] })
    }
    req.coil = coil
    next()
}

export const validatePartNumberExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const partNumber = await PartNumber.findByPk(req.params.id, { include: [dieInclude] })
    if (!partNumber) {
        return res.status(404).json({ errors: [apiError("part_number_not_found")] })
    }
    req.partNumber = partNumber
    next()
}

export const validateDieExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const die = await Die.findByPk(req.params.id, {
        include: [partNumbersInclude, pressesInclude, dieMaterialInclude],
        order: [[{ model: Press, as: "presses" }, "number", "ASC"]]
    })
    if (!die) {
        return res.status(404).json({ errors: [apiError("die_not_found")] })
    }
    req.die = die
    next()
}

export const validatePressExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const press = await Press.findByPk(req.params.id, {
        attributes: { include: [[pressOrderCount, "orderCount"]] },
        include: [diesInclude],
        order: [[{ model: Die, as: "dies" }, "name", "ASC"]]
    })
    if (!press) {
        return res.status(404).json({ errors: [apiError("press_not_found")] })
    }
    req.press = press
    next()
}

export const validateOrderExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const order = await ProductionOrder.findByPk(req.params.id, { include: orderDetailIncludes })
    if (!order) {
        return res.status(404).json({ errors: [apiError("order_not_found")] })
    }
    req.order = order
    next()
}

// An hour of the order in the address, and only of that order
export const validateOrderHourExists: RequestHandler<{ id: string; hourId: string }> = async (
    req,
    res,
    next
) => {
    const orderHour = await ProductionOrderHour.findOne({
        where: { id: req.params.hourId, orderId: req.params.id }
    })
    if (!orderHour) {
        return res.status(404).json({ errors: [apiError("hour_not_found")] })
    }
    req.orderHour = orderHour
    next()
}

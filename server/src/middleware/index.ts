import { ErrorRequestHandler, RequestHandler } from "express"
import { validationResult } from "express-validator"
import { UniqueConstraintError } from "sequelize"
import Material from "../models/Material.model"
import Supplier from "../models/Supplier.model"
import SteelCoil, { materialInclude, supplierInclude } from "../models/SteelCoil.model"
import PartNumber from "../models/PartNumber.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import Role from "../models/Role.model"
import User from "../models/User.model"
import { pressOrderCount } from "../handlers/press"
import {
    dieInclude,
    dieMaterialInclude,
    diesInclude,
    materialDieInclude,
    orderDetailIncludes,
    partNumbersInclude,
    pressesInclude
} from "../models/includes"

export const handleInputErrors: RequestHandler = (req, res, next) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({
            errors: errors.array().map((error) => ({
                msg: error.msg,
                path: error.type === "field" ? error.path : undefined
            }))
        })
    }
    next()
}

// The field of each unique constraint, by constraint name. Sequelize reads the field from
// the PostgreSQL message, which fails when PostgreSQL answers in another language
const uniqueConstraints: Record<string, { msg: string; path: string }> = {
    materials_code_key: { msg: "Code already exists", path: "code" },
    suppliers_name_key: { msg: "Name already exists", path: "name" },
    steel_coils_folio_key: { msg: "Folio already exists", path: "folio" },
    part_numbers_code_key: { msg: "Code already exists", path: "code" },
    dies_name_key: { msg: "Name already exists", path: "name" },
    dies_materialId_key: { msg: "Material belongs to another die", path: "materialId" },
    roles_name_key: { msg: "Name already exists", path: "name" },
    users_username_key: { msg: "Username already exists", path: "username" },
    presses_number_key: { msg: "Number already exists", path: "number" },
    part_numbers_dieId_position_key: {
        msg: "The die already has a part number in that position",
        path: "position"
    },
    production_orders_number_key: { msg: "Number already exists", path: "number" },
    production_order_hours_orderId_hour_key: {
        msg: "The order already has that hour",
        path: "hour"
    }
}

export const handleErrors: ErrorRequestHandler = (err, req, res, next) => {
    if (err instanceof UniqueConstraintError) {
        const constraint = (err.parent as { constraint?: string }).constraint ?? ""
        const error = uniqueConstraints[constraint] ?? { msg: "Value already exists" }
        return res.status(409).json({ errors: [error] })
    }

    const status = err.status || 500
    if (status === 500) console.error(err)
    const message = status === 500 ? "Internal server error" : err.message

    res.status(status).json({ errors: [{ msg: message }] })
}

export const notFound: RequestHandler = (req, res) => {
    res.status(404).json({ errors: [{ msg: "Route not found" }] })
}

export const validateMaterialExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const material = await Material.findByPk(req.params.id, { include: [materialDieInclude] })
    if (!material) {
        return res.status(404).json({ errors: [{ msg: "Material not found" }] })
    }
    req.material = material
    next()
}

export const validateSupplierExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const supplier = await Supplier.findByPk(req.params.id)
    if (!supplier) {
        return res.status(404).json({ errors: [{ msg: "Supplier not found" }] })
    }
    req.supplier = supplier
    next()
}

export const validateUserExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const user = await User.findByPk(req.params.id, { include: [Role] })
    if (!user) {
        return res.status(404).json({ errors: [{ msg: "User not found" }] })
    }
    req.targetUser = user
    next()
}

export const validateRoleExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const role = await Role.findByPk(req.params.id)
    if (!role) {
        return res.status(404).json({ errors: [{ msg: "Role not found" }] })
    }
    req.role = role
    next()
}

export const validateCoilExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const coil = await SteelCoil.findByPk(req.params.id, {
        include: [materialInclude, supplierInclude]
    })
    if (!coil) {
        return res.status(404).json({ errors: [{ msg: "Coil not found" }] })
    }
    req.coil = coil
    next()
}

export const validatePartNumberExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const partNumber = await PartNumber.findByPk(req.params.id, { include: [dieInclude] })
    if (!partNumber) {
        return res.status(404).json({ errors: [{ msg: "Part number not found" }] })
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
        return res.status(404).json({ errors: [{ msg: "Die not found" }] })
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
        return res.status(404).json({ errors: [{ msg: "Press not found" }] })
    }
    req.press = press
    next()
}

export const validateOrderExists: RequestHandler<{ id: string }> = async (req, res, next) => {
    const order = await ProductionOrder.findByPk(req.params.id, { include: orderDetailIncludes })
    if (!order) {
        return res.status(404).json({ errors: [{ msg: "Order not found" }] })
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
        return res.status(404).json({ errors: [{ msg: "Hour not found" }] })
    }
    req.orderHour = orderHour
    next()
}

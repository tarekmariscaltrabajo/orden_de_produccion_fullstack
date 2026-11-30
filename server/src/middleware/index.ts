import { ErrorRequestHandler, RequestHandler } from "express"
import { validationResult } from "express-validator"
import { UniqueConstraintError } from "sequelize"
import Material from "../models/Material.model"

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
    materials_code_key: { msg: "Code already exists", path: "code" }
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
    const material = await Material.findByPk(req.params.id)
    if (!material) {
        return res.status(404).json({ errors: [{ msg: "Material not found" }] })
    }
    req.material = material
    next()
}

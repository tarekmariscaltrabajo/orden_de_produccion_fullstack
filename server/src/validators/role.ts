import { body, query } from "express-validator"
import { Permission, PERMISSIONS } from "../models/Role.model"

// Each validator builds new chains: a chain is mutable, so sharing one between routes would
// leak .optional() from one route into the other

const roleFields = () => [
    body("name")
        .exists()
        .withMessage("Name is required")
        .bail()
        .isString()
        .withMessage("Name must be a string")
        .bail()
        .customSanitizer((value: string) => value.trim().replace(/\s+/g, " "))
        .notEmpty()
        .withMessage("Name is required")
        .bail()
        .isLength({ max: 50 })
        .withMessage("Name must be up to 50 characters"),
    // Empty is fine: a role that only looks things up
    body("permissions")
        .exists()
        .withMessage("Permissions are required")
        .bail()
        .custom(
            (value) =>
                Array.isArray(value) &&
                value.every((each: Permission) => PERMISSIONS.includes(each))
        )
        .withMessage(`Permissions must be a list of: ${PERMISSIONS.join(", ")}`)
]

export const createRoleValidator = roleFields()

export const updateRoleValidator = [
    ...roleFields(),
    body("isActive")
        .exists()
        .withMessage("isActive is required")
        .bail()
        .custom((value) => typeof value === "boolean")
        .withMessage("isActive must be true or false")
]

export const listRolesValidator = [
    query("includeInactive")
        .optional()
        .isIn(["true", "false"])
        .withMessage("includeInactive must be true or false")
]

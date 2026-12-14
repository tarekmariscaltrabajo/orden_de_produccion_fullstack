import { body, query } from "express-validator"

// Each validator builds new chains: a chain is mutable, so sharing one between routes would
// leak .optional() from one route into the other

// María, MARIA and maria are the same user: a tablet's keyboard adds capitals and accents on
// its own. \p{M} are the accents once they are apart from their letter
export const normalUsername = (value: string) =>
    value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

export const USERNAME = /^[a-z0-9](?:[a-z0-9._-]{0,28}[a-z0-9])$/

const username = () =>
    body("username")
        .exists()
        .withMessage("Username is required")
        .bail()
        .isString()
        .withMessage("Username must be a string")
        .bail()
        .customSanitizer(normalUsername)
        .notEmpty()
        .withMessage("Username is required")

const isBoolean = (value: unknown) => typeof value === "boolean"
const isId = (value: unknown) =>
    Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 2147483647

const userFields = () => [
    username()
        .bail()
        .matches(USERNAME)
        .withMessage(
            "Username must be 2 to 30 letters, digits, dots, hyphens or underscores, and start and end with a letter or a digit"
        ),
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
        .isLength({ max: 80 })
        .withMessage("Name must be up to 80 characters"),
    body("roleId")
        .exists()
        .withMessage("Role is required")
        .bail()
        .custom(isId)
        .withMessage("Role must be a valid id")
]

export const createUserValidator = userFields()

export const updateUserValidator = [
    ...userFields(),
    body("isActive")
        .exists()
        .withMessage("isActive is required")
        .bail()
        .custom(isBoolean)
        .withMessage("isActive must be true or false")
]

export const listUsersValidator = [
    query("includeInactive")
        .optional()
        .isIn(["true", "false"])
        .withMessage("includeInactive must be true or false"),
    query("search")
        .optional()
        .isString()
        .withMessage("Search must be a string")
        .bail()
        .trim()
        .isLength({ max: 80 })
        .withMessage("Search must be up to 80 characters")
]

// Not trimmed: a password can have spaces. Up to 200 so a huge one does not keep the server
// busy hashing it
const secret = () =>
    body("secret")
        .exists()
        .withMessage("PIN or password is required")
        .bail()
        .isString()
        .withMessage("PIN or password must be a string")
        .bail()
        .isLength({ min: 1, max: 200 })
        .withMessage("PIN or password must be up to 200 characters")

// Only that both are there: what makes a good username or PIN would tell what to try
export const loginValidator = [username(), secret()]

export const chooseSecretValidator = [secret()]

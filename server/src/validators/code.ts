import { body } from "express-validator"

// What a code can carry: letters A to Z, digits, spaces and _ . - /, the signs real codes
// bring ("4001800_00037 28001277", "AC-GALV-1.2"). No accents, Ñ, emoji or invisible
// characters. Checked before the uppercase, which would turn ß into SS
const CODE_CHARACTERS = /^[A-Za-z0-9 _.\-/]+$/
const LETTER_OR_DIGIT = /[A-Z0-9]/

// Two codes that differ only in a run of spaces would look the same: keep one
const oneSpace = (value: string) => value.replace(/ {2,}/g, " ")

// The code of a material or a part number, or the name of a die: required, trimmed, in
// uppercase, with single spaces, up to max characters and only the characters above.
// A new chain each time: a chain is mutable, and sharing one would leak .optional()
export const codeField = (field: string, label: string, max: number) =>
    body(field)
        .exists()
        .withMessage(`${label} is required`)
        .bail()
        .isString()
        .withMessage(`${label} must be a string`)
        .bail()
        .trim()
        .notEmpty()
        .withMessage(`${label} cannot be empty`)
        .bail()
        .matches(CODE_CHARACTERS)
        .withMessage(`${label} can only have letters, numbers, spaces and _ . - /`)
        .bail()
        .toUpperCase()
        .customSanitizer(oneSpace)
        .isLength({ max })
        .withMessage(`${label} must be up to ${max} characters`)
        .bail()
        .matches(LETTER_OR_DIGIT)
        .withMessage(`${label} must have a letter or a number`)

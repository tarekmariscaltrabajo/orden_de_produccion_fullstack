import { check, maxLength, nonEmpty, pipe, string, toUpperCase, transform, trim } from "valibot"

// What a code can carry, the same as the server: letters A to Z, digits, spaces and _ . - /.
// Checked before the uppercase, which would turn ß into SS
const CODE_CHARACTER = /[A-Za-z0-9 _.\-/]/
const LETTER_OR_DIGIT = /[A-Za-z0-9]/

// Under each code field
export const CODE_HELP = "Letras, números, espacio y _ . - /"

// The first character a code cannot carry, as the form can show it. A space that is not a
// plain one, or a character that does not show, gets a name instead
function firstWrongCharacter(value: string) {
    const wrong = Array.from(value).find((character) => !CODE_CHARACTER.test(character))
    if (wrong === undefined) return undefined
    return /[\s\p{Cf}]/u.test(wrong) ? "un espacio especial o un carácter invisible" : `«${wrong}»`
}

// The code of a material or a part number, or the name of a die: trimmed, in uppercase and
// with one space for each run, as the server saves it. What says "el código" or "el nombre"
export const codeSchema = (what: "código" | "nombre", max: number) =>
    pipe(
        string(),
        trim(),
        nonEmpty(`Escribe el ${what}.`),
        check(
            (value) => firstWrongCharacter(value) === undefined,
            (issue) =>
                `El ${what} no puede llevar ${firstWrongCharacter(String(issue.input))}. ${CODE_HELP}.`
        ),
        toUpperCase(),
        transform((value) => value.replace(/ {2,}/g, " ")),
        maxLength(max, `El ${what} puede tener hasta ${max} caracteres.`),
        check(
            (value) => LETTER_OR_DIGIT.test(value),
            `El ${what} necesita al menos una letra o un número.`
        )
    )

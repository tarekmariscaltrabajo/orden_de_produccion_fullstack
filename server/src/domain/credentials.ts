import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "crypto"
import { promisify } from "util"

const derive = promisify(scrypt) as (
    secret: string,
    salt: Buffer,
    length: number
) => Promise<Buffer>

const KEY_LENGTH = 64

// A PIN or a password as it is stored: scrypt with its own salt, so two people with the same
// PIN have different hashes
export async function hashSecret(secret: string) {
    const salt = randomBytes(16)
    const key = await derive(secret, salt, KEY_LENGTH)
    return `${salt.toString("hex")}:${key.toString("hex")}`
}

export async function verifySecret(secret: string, stored: string) {
    const [salt, key] = stored.split(":").map((part) => Buffer.from(part, "hex"))
    return timingSafeEqual(await derive(secret, salt, KEY_LENGTH), key)
}

// What a sign-in with a user that does not exist is checked against, so it takes as long as a
// wrong PIN and does not tell which of the two it was
const nobody = hashSecret(randomBytes(16).toString("hex"))
export const verifyNobody = async (secret: string) => verifySecret(secret, await nobody)

export const isPin = (value: string) => /^\d{4}$/.test(value)

// The PINs anyone would try first: one digit repeated (0000) or a run (1234, 4321)
export function isEasyPin(pin: string) {
    const steps = [...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i]))
    return [0, 1, -1].includes(steps[0]) && steps.every((step) => step === steps[0])
}

function temporaryPin(): string {
    const pin = String(randomInt(10_000)).padStart(4, "0")
    return isEasyPin(pin) ? temporaryPin() : pin
}

// Without the letters and digits that get mixed up when read aloud or copied: 0/o, 1/l/i
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"
const temporaryPassword = () =>
    Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("")

// What an administrator hands over for the first sign-in: a password to another administrator,
// a PIN to everyone else
export const temporarySecret = (isAdmin: boolean) =>
    isAdmin ? temporaryPassword() : temporaryPin()

// The token goes to the browser's cookie and only its hash is stored. A plain hash is enough:
// nobody can guess 32 random bytes
export const newToken = () => randomBytes(32).toString("hex")
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

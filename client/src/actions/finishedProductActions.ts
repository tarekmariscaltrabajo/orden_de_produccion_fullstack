import { isAxiosError } from "axios"
import type { ActionFunctionArgs } from "react-router"
import { createAdjustment, createExit } from "../services/FinishedProductService"
import { MAX_MOVEMENT_PIECES } from "../types/finishedProduct"
import { formatNumber } from "../utils/format"
import { plantDay } from "../utils/shift"

export type MovementFormErrors = Partial<
    Record<"partNumberId" | "quantity" | "day" | "text" | "form", string[]>
>
export type MovementKindToRecord = "exit" | "adjustment"

// Pieces as typed, or NaN: whole, with commas read as thousands (1,250). An adjustment may
// carry a sign; a number with commas does not start with 0
export function piecesOf(value: string, signed: boolean) {
    let text = value.trim().replace("−", "-")
    let sign = 1
    if (signed && /^[+-]/.test(text)) {
        sign = text.startsWith("-") ? -1 : 1
        text = text.slice(1).trim()
    }
    if (/^\d+$/.test(text)) return sign * Number(text)
    if (/^[1-9]\d{0,2}(,\d{3})+$/.test(text)) return sign * Number(text.replaceAll(",", ""))
    return NaN
}

export function quantityError(value: string, kind: MovementKindToRecord) {
    if (value.trim() === "") return "Escribe la cantidad."
    const pieces = piecesOf(value, kind === "adjustment")
    if (Number.isNaN(pieces)) {
        return kind === "exit"
            ? "Escribe un número entero, como 600."
            : "Escribe un número entero: positivo suma, negativo resta (−5)."
    }
    if (kind === "exit" && pieces === 0) return "Sale al menos 1 pieza."
    if (pieces === 0) return "Un ajuste no puede ser 0."
    if (Math.abs(pieces) > MAX_MOVEMENT_PIECES) return "Hasta 10,000,000 piezas."
    return undefined
}

export function dayError(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Elige la fecha."
    if (value > plantDay()) return "No puede ser una fecha futura."
    return undefined
}

export function textError(value: string, kind: MovementKindToRecord) {
    const max = kind === "exit" ? 100 : 255
    if (value.trim() === "") {
        return kind === "exit"
            ? "Escribe la remisión o la factura."
            : "Escribe el motivo del ajuste."
    }
    if (value.trim().length > max) return `Hasta ${max} caracteres.`
    return undefined
}

// Reads an exit or an adjustment, or says what is wrong, field by field
function readForm(form: FormData, kind: MovementKindToRecord) {
    const errors: MovementFormErrors = {}
    const partNumberId = Number(form.get("partNumberId"))
    const quantity = String(form.get("quantity") ?? "")
    const day = String(form.get("day") ?? "")
    const text = String(form.get("text") ?? "")

    if (!Number.isInteger(partNumberId) || partNumberId < 1) {
        errors.partNumberId = ["Elige el número de parte."]
    }
    const quantityProblem = quantityError(quantity, kind)
    if (quantityProblem) errors.quantity = [quantityProblem]
    const dayProblem = dayError(day)
    if (dayProblem) errors.day = [dayProblem]
    const textProblem = textError(text, kind)
    if (textProblem) errors.text = [textProblem]

    if (Object.keys(errors).length > 0) return { errors }
    return {
        partNumberId,
        quantity: piecesOf(quantity, kind === "adjustment"),
        day,
        text: text.trim()
    }
}

// The API's answers, in the plant's words
function serverErrors(error: unknown): { errors: MovementFormErrors } {
    if (isAxiosError(error) && [400, 404, 409].includes(error.response?.status ?? 0)) {
        const problem = error.response?.data?.errors?.[0] ?? {}
        const stock = problem.details?.stockPieces
        switch (problem.msg) {
            case "Not enough stock":
                return {
                    errors: {
                        quantity: [`No hay tantas: la existencia es ${formatNumber(stock ?? 0)}.`]
                    }
                }
            case "The stock cannot go below 0":
                return {
                    errors: {
                        quantity: [
                            `Dejaría la existencia abajo de 0: hay ${formatNumber(stock ?? 0)}.`
                        ]
                    }
                }
            case "Day cannot be in the future":
                return { errors: { day: ["No puede ser una fecha futura."] } }
            case "Part number not found":
                return { errors: { partNumberId: ["Ese número de parte ya no existe."] } }
        }
        return { errors: { form: ["No se pudo registrar. Revisa los datos."] } }
    }
    throw error
}

// Records an exit or an adjustment, as the form says
export async function movementAction({ request }: ActionFunctionArgs) {
    const form = await request.formData()
    const kind: MovementKindToRecord = form.get("kind") === "adjustment" ? "adjustment" : "exit"
    const read = readForm(form, kind)
    if ("errors" in read) return { errors: read.errors }

    try {
        if (kind === "exit") {
            await createExit(read.partNumberId, {
                quantity: read.quantity,
                day: read.day,
                reference: read.text
            })
        } else {
            await createAdjustment(read.partNumberId, {
                quantity: read.quantity,
                day: read.day,
                reason: read.text
            })
        }
        return { done: true as const, partNumberId: read.partNumberId }
    } catch (error) {
        return serverErrors(error)
    }
}

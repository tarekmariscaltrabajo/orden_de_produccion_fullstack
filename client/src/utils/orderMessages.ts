import type { CoilProblem } from "../types/order"

// Why a coil cannot go in a new order, in the plant's words. The API answers in English
export function coilProblemMessage({ msg, details }: CoilProblem) {
    switch (msg) {
        case "Coil is inactive":
            return "Está dado de baja. No se puede usar."
        case "Coil is consumed":
            return "Ya se usó todo. No le queda acero."
        case "Coil is in an open order":
            return `Está en la orden ${details?.orderNumber}, todavía abierta. Ciérrala primero: la siguiente arranca con lo que le quede.`
        case "Coil ran on another die":
            return `Ya corrió en el troquel ${details?.dieName}. Solo puede volver a ese troquel, porque su avance es de ese.`
        default:
            return "Este rollo no se puede usar en una orden nueva."
    }
}

// What the API says about the rest of the order, by message
export const orderServerMessages: Record<string, string> = {
    "Number already exists": "Ya existe una orden con ese número.",
    "Die does not exist": "Ese troquel ya no existe. Elige otro.",
    "Die is inactive": "Ese troquel está inactivo. Elige otro.",
    "Die is missing part numbers":
        "A este troquel le falta un número de parte activo. Revísalo en Catálogos.",
    "Press does not exist": "Esa prensa ya no existe. Elige otra.",
    "Press is inactive": "Esa prensa está inactiva. Elige otra.",
    "The die does not run on that press": "Este troquel no corre en esa prensa.",
    "Coil does not exist": "No hay ningún rollo con ese folio.",
    "The coil gives more pieces than an order can record":
        "Este rollo da más piezas de las que cabe registrar. Revisa sus medidas en Aceros."
}

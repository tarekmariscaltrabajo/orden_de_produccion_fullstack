import { orderStatusLabels, type CoilProblem, type TakenNumber } from "../types/order"

// The order that already has the number typed, in the plant's words. A deactivated one keeps
// its number too, which surprises: it says so
export function takenNumberMessage({ number, status, pressNumber }: TakenNumber) {
    if (status === "inactive") {
        return `Ya existe la orden ${number}, dada de baja (prensa ${pressNumber}). Su número no se puede volver a usar.`
    }
    return `Ya existe la orden ${number} (${orderStatusLabels[status].toLowerCase()}, prensa ${pressNumber}).`
}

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
    // The coil turned out of another material only on saving: the die changed meanwhile
    "Reason is required for a coil of another material":
        "El rollo es de otro material que el del troquel: escribe el motivo.",
    "Username of who authorizes is required": "Escribe el usuario de quien autoriza.",
    "PIN or password of who authorizes is required": "Escribe el PIN de quien autoriza.",
    "Wrong user or PIN": "Usuario o PIN incorrectos.",
    "They must choose their own PIN or password first":
        "Su PIN es temporal: primero tiene que entrar y elegir el suyo.",
    "Their role cannot authorize another material":
        "Su rol no puede autorizar un rollo de otro material.",
    "The coil gives more pieces than an order can record":
        "Este rollo da más piezas de las que cabe registrar. Revisa sus medidas en Aceros."
}

import { orderStatusLabels, type CoilProblem, type TakenNumber } from "../types/order"
import type { ErrorMessages } from "./apiError"

// The order that already has the number typed, in the plant's words. A deactivated one keeps
// its number too, which surprises: it says so
export function takenNumberMessage({ number, status, pressNumber }: TakenNumber) {
    if (status === "inactive") {
        return `Ya existe la orden ${number}, dada de baja (prensa ${pressNumber}). Su número no se puede volver a usar.`
    }
    return `Ya existe la orden ${number} (${orderStatusLabels[status].toLowerCase()}, prensa ${pressNumber}).`
}

// Why a coil cannot go in a new order, in the plant's words
export function coilProblemMessage({ code, details }: CoilProblem) {
    switch (code) {
        case "coil_inactive":
            return "Está dado de baja. No se puede usar."
        case "coil_consumed":
            return "Ya se usó todo. No le queda acero."
        case "coil_in_open_order":
            return `Está en la orden ${details?.orderNumber}, todavía abierta. Ciérrala primero: la siguiente arranca con lo que le quede.`
        case "coil_of_another_die":
            return `Ya corrió en el troquel ${details?.dieName}. Solo puede volver a ese troquel, porque su avance es de ese.`
        default:
            return "Este rollo no se puede usar en una orden nueva."
    }
}

// What the API says about the rest of the order
export const orderServerMessages: ErrorMessages = {
    number_taken: "Ya existe una orden con ese número.",
    die_does_not_exist: "Ese troquel ya no existe. Elige otro.",
    die_inactive: "Ese troquel está inactivo. Elige otro.",
    die_missing_part_numbers:
        "A este troquel le falta un número de parte activo. Revísalo en Catálogos.",
    press_does_not_exist: "Esa prensa ya no existe. Elige otra.",
    press_inactive: "Esa prensa está inactiva. Elige otra.",
    die_not_on_press: "Este troquel no corre en esa prensa.",
    coil_does_not_exist: "No hay ningún rollo con ese folio.",
    // The coil turned out of another material only on saving: the die changed meanwhile
    reason_needed: "El rollo es de otro material que el del troquel: escribe el motivo.",
    authorizer_username_needed: "Escribe el usuario de quien autoriza.",
    authorizer_secret_needed: "Escribe el PIN de quien autoriza.",
    wrong_credentials: "Usuario o PIN incorrectos.",
    authorizer_own_secret_needed: "Su PIN es temporal: primero tiene que entrar y elegir el suyo.",
    authorizer_cannot: "Su rol no puede autorizar un rollo de otro material.",
    goal_too_big:
        "Este rollo da más piezas de las que cabe registrar. Revisa sus medidas en Aceros."
}

import { coilStatusLabels } from "../types/coil"
import { orderStatusLabels } from "../types/order"
import type { TraceMatch } from "../types/traceability"

// The search field says what the text looks like while it is typed. Only a guess: the search
// itself says what it is
export function recognize(text: string) {
    const value = text.trim()
    if (!value) return null
    if (/^\d+\.\d+$/.test(value)) return "Es un subfolio"
    // Julian day, press, shift and a folio of 4 or more digits
    if (/^\d{9,}$/.test(value)) return "Parece un lote"
    if (/^\d+$/.test(value)) return "Folio, orden o factura"
    return "Factura o número de parte"
}

// A lot is julian day (3) + press (2) + shift (1) + the coil's folio
export function readLot(lot: string) {
    if (!/^\d{7,}$/.test(lot)) return null
    return {
        julianDay: lot.slice(0, 3),
        press: lot.slice(3, 5),
        shift: lot.slice(5, 6),
        folio: lot.slice(6)
    }
}

// A screen of traceability, keeping what was searched so the field shows it
export function traceLink(path: string, search: string | number) {
    return `/trazabilidad/${path}?buscar=${encodeURIComponent(String(search))}`
}

// Where each match opens. An invoice opens with every coil on it
export function traceAddress(match: TraceMatch, search: string) {
    switch (match.kind) {
        case "coil":
            return traceLink(`rollos/${match.coil.id}`, search)
        case "subfolio":
        case "order":
        case "lot":
            return traceLink(`ordenes/${match.order.id}`, search)
        case "invoice":
            return traceLink("facturas", match.invoice)
        case "partNumber":
            return traceLink(`numeros-de-parte/${match.partNumber.id}`, search)
    }
}

// "Primer uso", "segundo uso"… of a coil, from its subfolio
const ordinals = ["Primer", "Segundo", "Tercer", "Cuarto", "Quinto", "Sexto", "Séptimo", "Octavo"]
export function coilUseLabel(subfolio: string) {
    const sequence = Number(subfolio.split(".")[1])
    return sequence < ordinals.length
        ? `${ordinals[sequence]} uso del rollo`
        : `Uso ${sequence + 1} del rollo`
}

export const positionLabels = { left: "IZQ", right: "DER", center: "CENTRO" } as const

// What each match is, and a line to tell it from the others
export function describeMatch(match: TraceMatch) {
    switch (match.kind) {
        case "coil":
            return {
                kind: "Rollo",
                value: String(match.coil.folio),
                detail: `${match.coil.material.code} · ${coilStatusLabels[match.coil.status].toLowerCase()}`
            }
        case "subfolio":
            return {
                kind: "Subfolio",
                value: match.order.subfolio,
                detail: `Orden ${match.order.number} · prensa ${match.order.pressNumber} · ${orderStatusLabels[match.order.status].toLowerCase()}`
            }
        case "order":
            return {
                kind: "Orden",
                value: String(match.order.number),
                detail: `${match.order.subfolio} · prensa ${match.order.pressNumber} · ${orderStatusLabels[match.order.status].toLowerCase()}`
            }
        case "lot":
            return {
                kind: "Lote",
                value: match.order.lot,
                detail: `Orden ${match.order.number} · ${match.order.subfolio} · ${orderStatusLabels[match.order.status].toLowerCase()}`
            }
        case "invoice":
            return {
                kind: "Factura",
                value: match.invoice,
                detail: `${match.supplier?.name ?? "Sin proveedor"} · ${match.coilCount} ${match.coilCount === 1 ? "rollo" : "rollos"}`
            }
        case "partNumber":
            return {
                kind: "Número de parte",
                value: match.partNumber.code,
                detail: match.partNumber.name
            }
    }
}

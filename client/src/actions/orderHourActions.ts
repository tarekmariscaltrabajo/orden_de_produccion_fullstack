import { isAxiosError } from "axios"
import type { ActionFunctionArgs } from "react-router"
import { createOrderHour, deleteOrderHour, updateOrderHour } from "../services/OrderService"
import { MAX_PIECES_PER_HOUR, type OrderHourInput } from "../types/order"
import { idFrom } from "../utils/address"

// The fields of the hour form. Each part number of the order has two, named with its id:
// pieces-12 and scrap-12
export type HourFormErrors = Record<string, string[] | undefined>

// A count as typed, or NaN. Commas are read as thousands, as the plant writes them: 1,250
export function countOf(value: string) {
    const text = value.trim()
    if (/^\d+$/.test(text)) return Number(text)
    // A number with commas does not start with 0, since 0,250 could be a decimal comma
    if (/^[1-9]\d{0,2}(,\d{3})+$/.test(text)) return Number(text.replaceAll(",", ""))
    return NaN
}

// A count typed as text: whole, from 0. Empty is not 0: an hour says each number on purpose
export function countError(value: string, label: "las piezas" | "el scrap") {
    if (value.trim() === "") return `Escribe ${label}. Si no hubo, pon 0.`
    const count = countOf(value)
    if (Number.isNaN(count)) return "Escribe solo un número entero, como 450."
    if (count > MAX_PIECES_PER_HOUR) return "Hasta 1,000,000 por hora."
    return undefined
}

// Reads the hour form, or says what is wrong with it, field by field
export function readHourForm(form: FormData): { input?: OrderHourInput; errors?: HourFormErrors } {
    const errors: HourFormErrors = {}
    const hourText = String(form.get("hour") ?? "")
    const hour = Number(hourText)
    if (!/^\d{1,2}$/.test(hourText) || hour > 23) {
        errors.hour = ["Elige la hora."]
    }
    const shift = Number(form.get("shift"))
    if (shift !== 1 && shift !== 2) errors.shift = ["Elige el turno."]

    const parts = form.getAll("orderPartId").map((id) => {
        const orderPartId = Number(id)
        const pieces = String(form.get(`pieces-${orderPartId}`) ?? "")
        const scrap = String(form.get(`scrap-${orderPartId}`) ?? "")
        const piecesError = countError(pieces, "las piezas")
        const scrapError = countError(scrap, "el scrap")
        if (piecesError) errors[`pieces-${orderPartId}`] = [piecesError]
        if (scrapError) errors[`scrap-${orderPartId}`] = [scrapError]
        return { orderPartId, pieces: countOf(pieces), scrapPieces: countOf(scrap) }
    })

    if (Object.keys(errors).length > 0) return { errors }
    return { input: { hour, shift: shift as 1 | 2, parts } }
}

// What the API says, in the plant's words
const serverMessages: Record<string, { field: string; message: string }> = {
    "The order already has that hour": { field: "hour", message: "Esa hora ya está capturada." },
    "Hours change only while the order is open": {
        field: "form",
        message: "La orden ya no está abierta: sus horas quedaron fijas."
    },
    "Parts must be the order's part numbers, each once": {
        field: "form",
        message: "La orden cambió mientras capturabas. Recarga la página y vuelve a capturar."
    },
    "Hour not found": {
        field: "form",
        message: "Esa hora ya no existe. Recarga la página."
    }
}

// Captures, corrects or takes out an hour of the order, as the button that sent it says
export async function orderHourAction({ request, params }: ActionFunctionArgs) {
    const form = await request.formData()
    const orderId = idFrom(params.id)
    const intent = String(form.get("intent"))
    const hourId = idFrom(String(form.get("hourId") ?? ""))

    try {
        if (intent === "delete") {
            await deleteOrderHour(orderId, hourId)
            return { done: true as const }
        }
        const { input, errors } = readHourForm(form)
        if (!input) return { errors: errors! }
        if (intent === "update") {
            await updateOrderHour(orderId, hourId, input)
        } else {
            await createOrderHour(orderId, input)
        }
        return { done: true as const }
    } catch (error) {
        if (isAxiosError(error) && [400, 404, 409].includes(error.response?.status ?? 0)) {
            const msg = error.response?.data?.errors?.[0]?.msg
            const known = serverMessages[msg] ?? {
                field: "form",
                message: "No se pudo guardar la hora. Revisa los datos."
            }
            return { errors: { [known.field]: [known.message] } as HourFormErrors }
        }
        throw error
    }
}

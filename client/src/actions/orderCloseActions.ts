import { isAxiosError } from "axios"
import type { ActionFunctionArgs } from "react-router"
import { closeOrder } from "../services/OrderService"
import { MAX_COIL_KG, type CloseOrderInput } from "../types/order"
import { idFrom } from "../utils/address"

export type CloseFormErrors = Partial<
    Record<"tipsAndTailsKg" | "steelFinished" | "leftoverKg" | "form", string[]>
>

// A weight as typed, or NaN: up to 2 decimals, with commas read as thousands, as the plant
// writes them: 1,250.5. A point may start or end it (.5, 5.). A number with commas does not
// start with 0, since 0,250 could be a decimal comma
export function weightOf(value: string) {
    const text = value.trim()
    if (/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return Number(text)
    if (/^[1-9]\d{0,2}(,\d{3})+(\.\d{0,2})?$/.test(text)) return Number(text.replaceAll(",", ""))
    return NaN
}

// What is wrong with a weight of the closing, if anything. Tips and tails may be left empty,
// when they were not weighed; the leftover may not
export function weightError(value: string, field: "tipsAndTailsKg" | "leftoverKg") {
    if (value.trim() === "") {
        return field === "leftoverKg" ? "Escribe lo que pesó el sobrante." : undefined
    }
    const weight = weightOf(value)
    if (Number.isNaN(weight)) return "Escribe los kg con hasta 2 decimales, como 38.5."
    if (weight === 0) {
        return field === "leftoverKg"
            ? "Si no sobró nada, el acero sí se terminó."
            : "Si se registraron, son más de 0 kg. Si no, déjalo vacío."
    }
    if (weight > MAX_COIL_KG) return "Hasta 50,000 kg."
    return undefined
}

// Reads the closing form, or says what is wrong with it, field by field
export function readCloseForm(form: FormData): {
    input?: CloseOrderInput
    errors?: CloseFormErrors
} {
    const errors: CloseFormErrors = {}
    const tips = String(form.get("tipsAndTailsKg") ?? "")
    const finished = form.get("steelFinished")
    const leftover = String(form.get("leftoverKg") ?? "")

    const tipsError = weightError(tips, "tipsAndTailsKg")
    if (tipsError) errors.tipsAndTailsKg = [tipsError]
    if (finished !== "yes" && finished !== "no") {
        errors.steelFinished = ["Elige si se terminó el acero."]
    }
    const leftoverError = finished === "no" ? weightError(leftover, "leftoverKg") : undefined
    if (leftoverError) errors.leftoverKg = [leftoverError]

    if (Object.keys(errors).length > 0) return { errors }
    const tipsAndTailsKg = tips.trim() === "" ? null : weightOf(tips)
    return {
        input:
            finished === "yes"
                ? { tipsAndTailsKg, steelFinished: true }
                : { tipsAndTailsKg, steelFinished: false, leftoverKg: weightOf(leftover) }
    }
}

// What the API says, in the plant's words, and the field it goes under
const serverMessages: Record<string, { field: keyof CloseFormErrors; message: string }> = {
    "Only an open order can be closed": {
        field: "form",
        message: "La orden ya no está abierta. Recarga la página."
    },
    "An order needs at least one hour to close": {
        field: "form",
        message: "Captura al menos una hora para cerrar la orden."
    },
    "Leftover must be less than the start weight": {
        field: "leftoverKg",
        message: "El sobrante tiene que pesar menos que el peso de inicio."
    },
    "Tips and tails must be less than the start weight": {
        field: "tipsAndTailsKg",
        message: "Las puntas y colas tienen que pesar menos que el peso de inicio."
    },
    "Tips and tails and leftover cannot weigh more than the start weight": {
        field: "leftoverKg",
        message: "Puntas y colas y sobrante, juntos, no pueden pesar más que el peso de inicio."
    }
}

// Closes the order in the address
export async function closeOrderAction({ request, params }: ActionFunctionArgs) {
    const { input, errors } = readCloseForm(await request.formData())
    if (!input) return { errors: errors! }
    try {
        await closeOrder(idFrom(params.id), input)
        return { done: true as const }
    } catch (error) {
        if (isAxiosError(error) && [400, 404, 409].includes(error.response?.status ?? 0)) {
            const known = serverMessages[error.response?.data?.errors?.[0]?.msg] ?? {
                field: "form",
                message: "No se pudo cerrar la orden. Revisa los datos."
            }
            return { errors: { [known.field]: [known.message] } as CloseFormErrors }
        }
        throw error
    }
}

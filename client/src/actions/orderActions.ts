import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import { createOrder, deactivateOrder } from "../services/OrderService"
import { DeactivateFormSchema } from "../types/coil"
import { NewOrderFormSchema } from "../types/order"
import { idFrom } from "../utils/address"
import { coilProblemMessage, orderServerMessages } from "../utils/orderMessages"

export type OrderFormErrors = Partial<
    Record<"number" | "dieId" | "pressId" | "shift" | "coilFolio", string[]>
>

// The form checks every field the same way, so only what depends on other data reaches the
// server: a number in use, or a die, press or coil that changed since the form was opened
function serverErrors(error: unknown): { errors: OrderFormErrors } {
    if (isAxiosError(error) && (error.response?.status === 400 || error.response?.status === 409)) {
        const errors: OrderFormErrors = {}
        for (const problem of error.response.data.errors ?? []) {
            const field = (problem.path ?? "number") as keyof OrderFormErrors
            errors[field] = [
                orderServerMessages[problem.msg] ??
                    (field === "coilFolio" ? coilProblemMessage(problem) : "Revisa este dato.")
            ]
        }
        return { errors }
    }
    throw error
}

export async function newOrderAction({ request }: ActionFunctionArgs) {
    const result = safeParse(NewOrderFormSchema, Object.fromEntries(await request.formData()))
    if (!result.success) {
        return { errors: flatten(result.issues).nested as OrderFormErrors }
    }

    let id: number
    try {
        id = (await createOrder(result.output)).id
    } catch (error) {
        return serverErrors(error)
    }
    // The new order opens in its detail
    return redirect(`/ordenes/${id}`)
}

const deactivateMessages: Record<string, string> = {
    "A closed order cannot be deactivated": "No se puede dar de baja: la orden ya se cerró.",
    "Order is already inactive": "La orden ya estaba dada de baja."
}

// Takes an open order out, with its reason
export async function deactivateOrderAction({ request, params }: ActionFunctionArgs) {
    const result = safeParse(DeactivateFormSchema, Object.fromEntries(await request.formData()))
    if (!result.success) {
        return { errors: flatten(result.issues).nested as { reason?: string[] } }
    }
    try {
        await deactivateOrder(idFrom(params.id), result.output.reason)
        return { done: true as const }
    } catch (error) {
        if (isAxiosError(error) && error.response?.status === 409) {
            const msg = error.response.data.errors?.[0]?.msg
            return { conflict: deactivateMessages[msg] ?? "No se pudo dar de baja la orden." }
        }
        throw error
    }
}

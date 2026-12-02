import { isAxiosError } from "axios"
import type { ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import { createOrder } from "../services/OrderService"
import { NewOrderFormSchema } from "../types/order"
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

    try {
        return { created: await createOrder(result.output) }
    } catch (error) {
        return serverErrors(error)
    }
}

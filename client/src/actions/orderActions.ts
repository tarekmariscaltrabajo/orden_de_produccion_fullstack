import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import { createOrder, deactivateOrder } from "../services/OrderService"
import { DeactivateFormSchema } from "../types/coil"
import type { Wait } from "../hooks/useCountdown"
import { NewOrderFormSchema, type NewOrderInput } from "../types/order"
import { isPin } from "../types/user"
import { idFrom } from "../utils/address"
import { problemsOf, type ErrorMessages } from "../utils/apiError"
import { coilProblemMessage, orderServerMessages } from "../utils/orderMessages"

export type OrderFormErrors = Partial<
    Record<
        | "number"
        | "dieId"
        | "pressId"
        | "shift"
        | "coilFolio"
        | "otherMaterialReason"
        | "authorizerUsername"
        | "authorizerSecret",
        string[]
    >
>

// wait: who authorizes had too many wrong tries, and how long until they can try again
export type NewOrderAnswer = { errors: OrderFormErrors; wait?: Wait & { username: string } }

// The form checks every field the same way, so only what depends on other data reaches the
// server: a number in use, a die, press or coil that changed since the form was opened, or the
// PIN of who authorizes
function serverErrors(error: unknown, username: string, withPassword: boolean): NewOrderAnswer {
    if (isAxiosError(error) && error.response?.status === 429) {
        const seconds = Number(error.response.data?.waitSeconds) || 0
        if (seconds > 0) {
            return { errors: {}, wait: { seconds, until: Date.now() + seconds * 1000, username } }
        }
        return { errors: { authorizerSecret: ["Demasiados intentos. Espera unos minutos."] } }
    }
    if (isAxiosError(error) && (error.response?.status === 400 || error.response?.status === 409)) {
        const errors: OrderFormErrors = {}
        for (const problem of problemsOf(error)) {
            const field = (problem.path ?? "number") as keyof OrderFormErrors
            errors[field] = [
                orderServerMessages[problem.code] ??
                    (field === "coilFolio" ? coilProblemMessage(problem) : "Revisa este dato.")
            ]
        }
        if (withPassword && problemsOf(error).some(({ code }) => code === "wrong_credentials")) {
            errors.authorizerSecret = ["Usuario o contraseña incorrectos."]
        }
        return { errors }
    }
    throw error
}

// With a coil of another material, why, and the user and PIN of who authorizes it if it is not
// who creates the order. A PIN that cannot be one is not sent: it would count as a wrong try
function missingAuthorization(
    input: NewOrderInput,
    by: "own" | "pin" | "password"
): OrderFormErrors | undefined {
    const errors: OrderFormErrors = {}
    if (!input.otherMaterialReason) {
        errors.otherMaterialReason = ["Escribe el motivo."]
    }
    if (by !== "own" && !input.authorizerUsername) {
        errors.authorizerUsername = ["Escribe el usuario de quien autoriza."]
    }
    if (by === "pin" && !isPin(input.authorizerSecret)) {
        errors.authorizerSecret = ["Escribe los 4 números de su PIN."]
    }
    if (by === "password" && !input.authorizerSecret) {
        errors.authorizerSecret = ["Escribe su contraseña."]
    }
    return Object.keys(errors).length > 0 ? errors : undefined
}

export async function newOrderAction({
    request
}: ActionFunctionArgs): Promise<Response | NewOrderAnswer> {
    const formData = await request.formData()
    const result = safeParse(NewOrderFormSchema, Object.fromEntries(formData))
    // Who the form asks to authorize: nobody, who creates the order, or somebody else
    const by = formData.get("authorizeWith") as "own" | "pin" | "password" | null
    if (!result.success) {
        return { errors: flatten(result.issues).nested as OrderFormErrors }
    }
    const { otherMaterialReason, authorizerUsername, authorizerSecret, ...order } = result.output
    if (by) {
        const errors = missingAuthorization(result.output, by)
        if (errors) return { errors }
    }
    const authorization =
        by === "own"
            ? { otherMaterialReason }
            : by
              ? { otherMaterialReason, authorizerUsername, authorizerSecret }
              : undefined

    let id: number
    try {
        id = (await createOrder(order, authorization)).id
    } catch (error) {
        return serverErrors(error, authorizerUsername, by === "password")
    }
    // The new order opens in its detail
    return redirect(`/ordenes/${id}`)
}

const deactivateMessages: ErrorMessages = {
    closed_order_stays: "No se puede dar de baja: la orden ya se cerró.",
    order_already_inactive: "La orden ya estaba dada de baja."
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
            const [problem] = problemsOf(error)
            return {
                conflict: deactivateMessages[problem?.code] ?? "No se pudo dar de baja la orden."
            }
        }
        throw error
    }
}

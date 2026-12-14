import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { PressFormErrors } from "../components/PressForm"
import { createPress, updatePress } from "../services/PressService"
import { PressFormSchema } from "../types/press"
import { idFrom } from "../utils/address"
import { problemsOf } from "../utils/apiError"

// What the API turns down: a number in use, or one that orders already carry in their lots
function numberErrors(error: unknown): { errors: PressFormErrors } {
    if (isAxiosError(error) && error.response?.status === 409) {
        const [problem] = problemsOf(error)
        return {
            errors: {
                number: [
                    problem?.code === "press_number_fixed"
                        ? "Ya no se puede cambiar: la prensa está en órdenes y sus lotes lo llevan."
                        : "Ya existe una prensa con ese número."
                ]
            }
        }
    }
    throw error
}

// Saved, the modal closes: back to the cards, keeping whether the inactive presses show
function backToCards(request: Request) {
    return redirect(`/catalogos/prensas${new URL(request.url).search}`)
}

async function readPressForm(request: Request) {
    const formData = Object.fromEntries(await request.formData())
    return safeParse(PressFormSchema, formData)
}

export async function newPressAction({ request }: ActionFunctionArgs) {
    const result = await readPressForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as PressFormErrors }
    }

    try {
        await createPress(result.output)
    } catch (error) {
        return numberErrors(error)
    }
    return backToCards(request)
}

export async function editPressAction({ request, params }: ActionFunctionArgs) {
    const result = await readPressForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as PressFormErrors }
    }

    try {
        await updatePress(idFrom(params.id), result.output)
    } catch (error) {
        return numberErrors(error)
    }
    return backToCards(request)
}

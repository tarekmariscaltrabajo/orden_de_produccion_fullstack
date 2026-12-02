import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { PressFormErrors } from "../components/PressForm"
import { createPress, updatePress } from "../services/PressService"
import { PressFormSchema } from "../types/press"

function duplicateNumberErrors(error: unknown): { errors: PressFormErrors } {
    if (isAxiosError(error) && error.response?.status === 409) {
        return { errors: { number: ["Ya existe una prensa con ese número."] } }
    }
    throw error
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
        const created = await createPress(result.output)
        return { created }
    } catch (error) {
        return duplicateNumberErrors(error)
    }
}

// Back to the cards once saved, keeping whether the inactive presses show
export async function editPressAction({ request, params }: ActionFunctionArgs) {
    const result = await readPressForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as PressFormErrors }
    }

    try {
        await updatePress(Number(params.id), result.output)
    } catch (error) {
        return duplicateNumberErrors(error)
    }
    return redirect(`/catalogos/prensas${new URL(request.url).search}`)
}

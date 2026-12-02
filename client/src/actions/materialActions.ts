import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { MaterialFormErrors } from "../components/MaterialForm"
import { createMaterial, updateMaterial } from "../services/MaterialService"
import { MaterialFormSchema } from "../types"
import { idFrom } from "../utils/address"

async function readMaterialForm(request: Request) {
    const formData = Object.fromEntries(await request.formData())
    return safeParse(MaterialFormSchema, formData)
}

function duplicateCodeErrors(error: unknown): { errors: MaterialFormErrors } {
    if (isAxiosError(error) && error.response?.status === 409) {
        return { errors: { code: ["Ya existe un material con ese código."] } }
    }
    throw error
}

export async function newMaterialAction({ request }: ActionFunctionArgs) {
    const result = await readMaterialForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as MaterialFormErrors }
    }

    try {
        const created = await createMaterial(result.output)
        return { created }
    } catch (error) {
        return duplicateCodeErrors(error)
    }
}

export async function editMaterialAction({ request, params }: ActionFunctionArgs) {
    const result = await readMaterialForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as MaterialFormErrors }
    }

    try {
        await updateMaterial(idFrom(params.id), result.output)
    } catch (error) {
        return duplicateCodeErrors(error)
    }
    return redirect("/catalogos/materiales")
}

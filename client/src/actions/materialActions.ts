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

// The API answers in English. The form already checks every field the same way, so only what
// depends on other data reaches here: a code in use, or one that can no longer change
const serverMessages: Record<string, string> = {
    "Code already exists": "Ya existe un material con ese código.",
    "Code cannot change: the material has coils":
        "Ya no se puede cambiar: el material tiene rollos."
}

function codeErrors(error: unknown): { errors: MaterialFormErrors } {
    if (isAxiosError(error) && error.response?.status === 409) {
        const msg = error.response.data.errors?.[0]?.msg
        return { errors: { code: [serverMessages[msg] ?? "Revisa este dato."] } }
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
        return codeErrors(error)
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
        return codeErrors(error)
    }
    return redirect("/catalogos/materiales")
}

import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { MaterialFormErrors } from "../components/MaterialForm"
import { createMaterial, updateMaterial } from "../services/MaterialService"
import { MaterialFormSchema } from "../types"
import { idFrom } from "../utils/address"
import { problemsOf, type ErrorMessages } from "../utils/apiError"

async function readMaterialForm(request: Request) {
    const formData = Object.fromEntries(await request.formData())
    return safeParse(MaterialFormSchema, formData)
}

// What the API turns down. The form already checks every field the same way, so only what
// depends on other data reaches here: a code in use, or one that can no longer change
const serverMessages: ErrorMessages = {
    code_taken: "Ya existe un material con ese código.",
    material_code_fixed: "Ya no se puede cambiar: el material tiene rollos."
}

function codeErrors(error: unknown): { errors: MaterialFormErrors } {
    if (isAxiosError(error) && error.response?.status === 409) {
        const [problem] = problemsOf(error)
        return { errors: { code: [serverMessages[problem?.code] ?? "Revisa este dato."] } }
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

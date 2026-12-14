import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { DieFormErrors } from "../components/DieForm"
import { createDie, updateDie } from "../services/DieService"
import { DieFormSchema } from "../types/die"
import { idFrom } from "../utils/address"
import { problemsOf, type ApiProblem, type ErrorMessages } from "../utils/apiError"

// What the API turns down. The form already checks every field the same way, so only
// what depends on other data reaches here: a name in use, or a kind that can no longer change
const serverMessages: ErrorMessages = {
    name_taken: "Ya existe un troquel con ese nombre.",
    die_kind_fixed: "El tipo ya no se puede cambiar: el troquel tiene números de parte.",
    die_pieces_fixed:
        "Las piezas por golpe ya no se pueden cambiar: el troquel tiene números de parte.",
    press_does_not_exist: "Una de las prensas ya no existe. Recarga la pantalla.",
    press_inactive: "Una de las prensas está inactiva. Quítala o actívala en Prensas.",
    material_does_not_exist: "Ese material ya no existe. Recarga la pantalla.",
    material_inactive: "Ese material está inactivo. Elige otro o actívalo en Materiales."
}

// A material another die took meanwhile: says which one, as the list would have shown it
function materialTakenMessage(details: ApiProblem["details"]) {
    return details?.dieName
        ? `Ese material ya es del troquel ${details.dieName}. Un material es de un solo troquel.`
        : "Ese material ya es de otro troquel. Un material es de un solo troquel."
}

function serverErrors(error: unknown): { errors: DieFormErrors } {
    if (isAxiosError(error) && (error.response?.status === 400 || error.response?.status === 409)) {
        const errors: DieFormErrors = {}
        for (const { code, path, details } of problemsOf(error)) {
            const field = (path ?? "name") as keyof DieFormErrors
            errors[field] = [
                code === "material_of_another_die"
                    ? materialTakenMessage(details)
                    : (serverMessages[code] ?? "Revisa este dato.")
            ]
        }
        return { errors }
    }
    throw error
}

async function readDieForm(request: Request) {
    const formData = await request.formData()
    // One pressIds for each checked press: fromEntries would keep only the last one
    return safeParse(DieFormSchema, {
        ...Object.fromEntries(formData),
        pressIds: formData.getAll("pressIds")
    })
}

export async function newDieAction({ request }: ActionFunctionArgs) {
    const result = await readDieForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as DieFormErrors }
    }

    try {
        const created = await createDie(result.output)
        return { created }
    } catch (error) {
        return serverErrors(error)
    }
}

export async function editDieAction({ request, params }: ActionFunctionArgs) {
    const result = await readDieForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as DieFormErrors }
    }

    try {
        await updateDie(idFrom(params.id), result.output)
    } catch (error) {
        return serverErrors(error)
    }
    return redirect("/catalogos/troqueles")
}

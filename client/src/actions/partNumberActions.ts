import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { PartNumberFormErrors } from "../components/PartNumberForm"
import { createPartNumber, updatePartNumber } from "../services/PartNumberService"
import { PartNumberFormSchema } from "../types/partNumber"
import { idFrom } from "../utils/address"
import { problemsOf, type ErrorMessages } from "../utils/apiError"

async function readPartNumberForm(request: Request) {
    const formData = Object.fromEntries(await request.formData())
    return safeParse(PartNumberFormSchema, formData)
}

// What the API turns down. The form already checks every field the same way, so only
// what depends on other data reaches here: a code in use, or a die that changed meanwhile
const serverMessages: ErrorMessages = {
    code_taken: "Ya existe un número de parte con ese código.",
    part_number_code_fixed:
        "Ya no se puede cambiar: el número de parte está en órdenes y sus etiquetas lo llevan.",
    position_taken: "Ese lugar del troquel ya tiene número de parte. Elige otro.",
    die_does_not_exist: "Ese troquel ya no existe. Elige otro.",
    die_inactive: "Ese troquel está inactivo. Elige otro o actívalo en Catálogos."
}

function serverErrors(error: unknown): { errors: PartNumberFormErrors } {
    if (isAxiosError(error) && (error.response?.status === 400 || error.response?.status === 409)) {
        const errors: PartNumberFormErrors = {}
        for (const { code, path } of problemsOf(error)) {
            const field = (path ?? "code") as keyof PartNumberFormErrors
            errors[field] = [serverMessages[code] ?? "Revisa este dato."]
        }
        return { errors }
    }
    throw error
}

export async function newPartNumberAction({ request }: ActionFunctionArgs) {
    const result = await readPartNumberForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as PartNumberFormErrors }
    }

    try {
        const created = await createPartNumber(result.output)
        return { created }
    } catch (error) {
        return serverErrors(error)
    }
}

export async function editPartNumberAction({ request, params }: ActionFunctionArgs) {
    const result = await readPartNumberForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as PartNumberFormErrors }
    }

    try {
        await updatePartNumber(idFrom(params.id), result.output)
    } catch (error) {
        return serverErrors(error)
    }
    return redirect("/catalogos/numeros-de-parte")
}

import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { PartNumberFormErrors } from "../components/PartNumberForm"
import { createPartNumber, updatePartNumber } from "../services/PartNumberService"
import { PartNumberFormSchema } from "../types/partNumber"

async function readPartNumberForm(request: Request) {
    const formData = Object.fromEntries(await request.formData())
    return safeParse(PartNumberFormSchema, formData)
}

function duplicateCodeErrors(error: unknown): { errors: PartNumberFormErrors } {
    if (isAxiosError(error) && error.response?.status === 409) {
        return { errors: { code: ["Ya existe un número de parte con ese código."] } }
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
        return duplicateCodeErrors(error)
    }
}

export async function editPartNumberAction({ request, params }: ActionFunctionArgs) {
    const result = await readPartNumberForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as PartNumberFormErrors }
    }

    try {
        await updatePartNumber(Number(params.id), result.output)
    } catch (error) {
        return duplicateCodeErrors(error)
    }
    return redirect("/catalogos/numeros-de-parte")
}

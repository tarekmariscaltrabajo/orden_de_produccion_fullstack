import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import { createCoil, deactivateCoil, reactivateCoil, updateCoil } from "../services/CoilService"
import { DeactivateFormSchema, EditCoilFormSchema, NewCoilFormSchema } from "../types/coil"
import { idFrom } from "../utils/address"

export type CoilFormErrors = Partial<
    Record<
        | "folio"
        | "materialId"
        | "supplierId"
        | "invoice"
        | "coilNumber"
        | "weightKg"
        | "widthMm"
        | "thicknessMm"
        | "feedMm"
        | "scrapPercent"
        | "notes",
        string[]
    >
>

// The API answers in English. The form already checks every field the same way, so only
// what depends on other data reaches here: a folio in use or a material that changed
const serverMessages: Record<string, string> = {
    "Folio already exists": "Ya existe un rollo con ese folio.",
    "Material does not exist": "Ese material ya no existe. Elige otro.",
    "Material is inactive": "Ese material está inactivo. Elige otro o actívalo en Catálogos.",
    "Supplier does not exist": "Ese proveedor ya no existe. Elige otro.",
    "Supplier is inactive": "Ese proveedor está inactivo. Elige otro o actívalo en Catálogos.",
    // Only when an order took the coil while the form was open
    "Cannot change once the coil has orders":
        "Ya no se puede cambiar: el rollo se usó en una orden. Recarga la página."
}

function serverErrors(error: unknown): { errors: CoilFormErrors } {
    if (isAxiosError(error) && (error.response?.status === 400 || error.response?.status === 409)) {
        const errors: CoilFormErrors = {}
        for (const { msg, path } of error.response.data.errors ?? []) {
            const field = (path ?? "folio") as keyof CoilFormErrors
            errors[field] = [serverMessages[msg] ?? "Revisa este dato."]
        }
        return { errors }
    }
    throw error
}

async function readForm(request: Request) {
    return Object.fromEntries(await request.formData())
}

export async function newCoilAction({ request }: ActionFunctionArgs) {
    const result = safeParse(NewCoilFormSchema, await readForm(request))
    if (!result.success) {
        return { errors: flatten(result.issues).nested as CoilFormErrors }
    }

    let id: number
    try {
        id = (await createCoil(result.output)).id
    } catch (error) {
        return serverErrors(error)
    }
    return redirect(`/aceros/rollos/${id}`)
}

export async function editCoilAction({ request, params }: ActionFunctionArgs) {
    const result = safeParse(EditCoilFormSchema, await readForm(request))
    if (!result.success) {
        return { errors: flatten(result.issues).nested as CoilFormErrors }
    }

    try {
        await updateCoil(idFrom(params.id), result.output)
    } catch (error) {
        return serverErrors(error)
    }
    return redirect(`/aceros/rollos/${params.id}`)
}

const statusMessages: Record<string, string> = {
    "A coil in process cannot be deactivated":
        "No se puede dar de baja: el rollo está en una orden abierta.",
    "A consumed coil cannot be deactivated": "No se puede dar de baja: el rollo ya se consumió.",
    "Coil is already inactive": "El rollo ya estaba dado de baja.",
    "Coil is not inactive": "El rollo ya estaba activo."
}

// Deactivates or reactivates the coil, as the button that sent the form says
export async function coilStatusAction({ request, params }: ActionFunctionArgs) {
    const form = await readForm(request)
    const id = idFrom(params.id)

    try {
        if (form.intent === "reactivate") {
            await reactivateCoil(id)
            return { done: "reactivated" as const }
        }
        const result = safeParse(DeactivateFormSchema, form)
        if (!result.success) {
            return { errors: flatten(result.issues).nested as { reason?: string[] } }
        }
        await deactivateCoil(id, result.output.reason)
        return { done: "deactivated" as const }
    } catch (error) {
        if (isAxiosError(error) && error.response?.status === 409) {
            const msg = error.response.data.errors?.[0]?.msg
            return { conflict: statusMessages[msg] ?? "No se pudo cambiar el estado del rollo." }
        }
        throw error
    }
}

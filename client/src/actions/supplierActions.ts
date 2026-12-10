import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { SupplierFormErrors } from "../components/SupplierForm"
import { createSupplier, updateSupplier } from "../services/SupplierService"
import { SupplierFormSchema } from "../types/supplier"
import { idFrom } from "../utils/address"

async function readSupplierForm(request: Request) {
    const formData = Object.fromEntries(await request.formData())
    return safeParse(SupplierFormSchema, formData)
}

function duplicateNameErrors(error: unknown): { errors: SupplierFormErrors } {
    if (isAxiosError(error) && error.response?.status === 409) {
        return { errors: { name: ["Ya existe un proveedor con ese nombre."] } }
    }
    throw error
}

export async function newSupplierAction({ request }: ActionFunctionArgs) {
    const result = await readSupplierForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as SupplierFormErrors }
    }

    try {
        const created = await createSupplier(result.output)
        return { created }
    } catch (error) {
        return duplicateNameErrors(error)
    }
}

export async function editSupplierAction({ request, params }: ActionFunctionArgs) {
    const result = await readSupplierForm(request)
    if (!result.success) {
        return { errors: flatten(result.issues).nested as SupplierFormErrors }
    }

    try {
        await updateSupplier(idFrom(params.id), result.output)
    } catch (error) {
        return duplicateNameErrors(error)
    }
    return redirect("/catalogos/proveedores")
}

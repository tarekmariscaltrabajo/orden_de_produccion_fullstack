import type { LoaderFunctionArgs } from "react-router"
import { getMaterialById, getMaterials } from "../services/MaterialService"
import { idFrom } from "../utils/address"

export async function materialsLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = Number(url.searchParams.get("pagina")) || 1
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 50 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 50)

    const materials = await getMaterials({ page, includeInactive, search })
    return { materials, includeInactive, search }
}

export async function editMaterialLoader({ params }: LoaderFunctionArgs) {
    return getMaterialById(idFrom(params.id))
}

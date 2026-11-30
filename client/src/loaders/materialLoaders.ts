import type { LoaderFunctionArgs } from "react-router"
import { getMaterialById, getMaterials } from "../services/MaterialService"

export async function materialsLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = Number(url.searchParams.get("pagina")) || 1
    const includeInactive = url.searchParams.get("inactivos") === "1"

    const materials = await getMaterials({ page, includeInactive })
    return { materials, includeInactive }
}

export async function editMaterialLoader({ params }: LoaderFunctionArgs) {
    return getMaterialById(Number(params.id))
}

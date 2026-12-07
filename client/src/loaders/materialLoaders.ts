import type { LoaderFunctionArgs } from "react-router"
import { getMaterialById, getMaterials } from "../services/MaterialService"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { materialSortColumns, readSort } from "../utils/sort"

export async function materialsLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = pageFrom(url)
    const limit = pageSizeFrom(url)
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 50 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 50)
    const sort = readSort(url, materialSortColumns)

    const materials = await getMaterials({ page, limit, includeInactive, search, sort })
    redirectPastLastPage(url, materials.meta)
    return { materials, includeInactive, search, sort }
}

export async function editMaterialLoader({ params }: LoaderFunctionArgs) {
    return getMaterialById(idFrom(params.id))
}

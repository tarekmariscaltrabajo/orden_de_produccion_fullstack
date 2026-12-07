import type { LoaderFunctionArgs } from "react-router"
import { getFinishedProduct, getFinishedProducts } from "../services/FinishedProductService"
import type { FinishedProductFilters } from "../types/finishedProduct"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { finishedProductSortColumns, readSort } from "../utils/sort"

// Reads the filters from the address. A value the API would reject is left out instead
function readFilters(url: URL): FinishedProductFilters {
    const params = url.searchParams
    const stock = params.get("existencia")
    return {
        page: pageFrom(url),
        limit: pageSizeFrom(url),
        search: (params.get("buscar") ?? "").trim().slice(0, 50),
        stock: stock === "con" ? "with" : stock === "sin" ? "without" : undefined,
        includeInactive: params.get("inactivos") === "1",
        sort: readSort(url, finishedProductSortColumns)
    }
}

// The list, and the active part numbers to choose from when recording a movement from it
export async function finishedProductsLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const filters = readFilters(url)
    const [list, choices] = await Promise.all([
        getFinishedProducts(filters),
        getFinishedProducts({ page: 1, search: "", includeInactive: false }, 100)
    ])
    redirectPastLastPage(url, list.meta)
    return { list, filters, choices: choices.data }
}

export async function finishedProductLoader({ params }: LoaderFunctionArgs) {
    return getFinishedProduct(idFrom(params.id))
}

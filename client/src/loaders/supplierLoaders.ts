import type { LoaderFunctionArgs } from "react-router"
import { getSupplierById, getSuppliers } from "../services/SupplierService"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { readSort, supplierSortColumns } from "../utils/sort"

export async function suppliersLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = pageFrom(url)
    const limit = pageSizeFrom(url)
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 100 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 100)
    const sort = readSort(url, supplierSortColumns)

    const suppliers = await getSuppliers({ page, limit, includeInactive, search, sort })
    redirectPastLastPage(url, suppliers.meta)
    return { suppliers, includeInactive, search, sort }
}

export async function editSupplierLoader({ params }: LoaderFunctionArgs) {
    return getSupplierById(idFrom(params.id))
}

import { parse } from "valibot"
import {
    FinishedProductResponseSchema,
    FinishedProductsResponseSchema,
    type AdjustmentInput,
    type ExitInput,
    type FinishedProductFilters,
    type FinishedProductListItem
} from "../types/finishedProduct"
import { sortQuery } from "../utils/sort"
import { api } from "./api"

export async function getFinishedProducts(filters: FinishedProductFilters) {
    const { data } = await api.get("/api/finished-products", {
        params: {
            page: filters.page,
            limit: filters.limit,
            search: filters.search || undefined,
            stock: filters.stock,
            includeInactive: filters.includeInactive ? "true" : undefined,
            ...sortQuery(filters.sort)
        }
    })
    return parse(FinishedProductsResponseSchema, data)
}

// Every active part number with its stock, for a list to choose from. The API gives up to 100
// per page
export async function getAllActiveFinishedProducts() {
    const items: FinishedProductListItem[] = []
    let page = 1
    let totalPages = 1
    do {
        const result = await getFinishedProducts({
            page,
            limit: 100,
            search: "",
            includeInactive: false
        })
        items.push(...result.data)
        totalPages = result.meta.totalPages
        page++
    } while (page <= totalPages)
    return items
}

export async function getFinishedProduct(partNumberId: number) {
    const { data } = await api.get(`/api/finished-products/${partNumberId}`)
    return parse(FinishedProductResponseSchema, data).data
}

// Pieces out to a customer, or a correction of the stock. They are never edited
export async function createExit(partNumberId: number, exit: ExitInput) {
    await api.post(`/api/finished-products/${partNumberId}/exits`, exit)
}

export async function createAdjustment(partNumberId: number, adjustment: AdjustmentInput) {
    await api.post(`/api/finished-products/${partNumberId}/adjustments`, adjustment)
}

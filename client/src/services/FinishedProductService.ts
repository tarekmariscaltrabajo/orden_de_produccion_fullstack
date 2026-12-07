import { parse } from "valibot"
import {
    FinishedProductResponseSchema,
    FinishedProductsResponseSchema,
    type AdjustmentInput,
    type ExitInput,
    type FinishedProductFilters
} from "../types/finishedProduct"
import { sortQuery } from "../utils/sort"
import { api } from "./api"

export async function getFinishedProducts(filters: FinishedProductFilters, limit?: number) {
    const { data } = await api.get("/api/finished-products", {
        params: {
            page: filters.page,
            limit: limit ?? filters.limit,
            search: filters.search || undefined,
            stock: filters.stock,
            includeInactive: filters.includeInactive ? "true" : undefined,
            ...sortQuery(filters.sort)
        }
    })
    return parse(FinishedProductsResponseSchema, data)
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

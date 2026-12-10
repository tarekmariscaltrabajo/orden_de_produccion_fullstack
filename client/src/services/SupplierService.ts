import { parse } from "valibot"
import {
    LastSupplierResponseSchema,
    SupplierResponseSchema,
    SuppliersResponseSchema,
    type Supplier,
    type SupplierInput
} from "../types/supplier"
import { sortQuery, type ListSort } from "../utils/sort"
import { api } from "./api"

type GetSuppliersOptions = {
    page: number
    limit?: number
    includeInactive: boolean
    search?: string
    sort?: ListSort
}

export async function getSuppliers({
    page,
    limit,
    includeInactive,
    search,
    sort
}: GetSuppliersOptions) {
    const { data } = await api.get("/api/suppliers", {
        params: {
            page,
            limit,
            includeInactive: includeInactive ? "true" : undefined,
            search: search || undefined,
            ...sortQuery(sort)
        }
    })
    return parse(SuppliersResponseSchema, data)
}

export async function getSupplierById(id: number) {
    const { data } = await api.get(`/api/suppliers/${id}`)
    return parse(SupplierResponseSchema, data).data
}

export async function createSupplier(supplier: SupplierInput) {
    const { data } = await api.post("/api/suppliers", supplier)
    return parse(SupplierResponseSchema, data).data
}

export async function updateSupplier(id: number, supplier: SupplierInput) {
    await api.put(`/api/suppliers/${id}`, supplier)
}

// Every supplier, for a list to choose from. The API gives up to 100 per page
export async function getAllSuppliers({ includeInactive }: { includeInactive: boolean }) {
    const suppliers: Supplier[] = []
    let page = 1
    let totalPages = 1
    do {
        const { data } = await api.get("/api/suppliers", {
            params: { page, limit: 100, includeInactive: includeInactive ? "true" : undefined }
        })
        const result = parse(SuppliersResponseSchema, data)
        suppliers.push(...result.data)
        totalPages = result.meta.totalPages
        page++
    } while (page <= totalPages)
    return suppliers
}

// The supplier of the last coil of the material that came with one, while it is active
export async function getLastSupplier(materialId: number) {
    const { data } = await api.get("/api/suppliers/last", { params: { materialId } })
    return parse(LastSupplierResponseSchema, data).data
}

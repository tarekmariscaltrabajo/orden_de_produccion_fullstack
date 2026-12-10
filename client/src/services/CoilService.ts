import { parse } from "valibot"
import {
    CoilResponseSchema,
    CoilsResponseSchema,
    type CoilStatus,
    type EditCoilInput,
    type NewCoilInput
} from "../types/coil"
import { CoilDetailResponseSchema } from "../types/coilDetail"
import { sortQuery, type ListSort } from "../utils/sort"
import { api } from "./api"

export type CoilFilters = {
    page: number
    limit?: number
    status?: CoilStatus
    materialId?: number
    supplierId?: number
    search?: string
    registeredFrom?: string
    registeredTo?: string
    sort?: ListSort
}

export async function getCoils(filters: CoilFilters) {
    const { data } = await api.get("/api/coils", {
        params: {
            page: filters.page,
            limit: filters.limit,
            status: filters.status,
            materialId: filters.materialId,
            supplierId: filters.supplierId,
            search: filters.search || undefined,
            registeredFrom: filters.registeredFrom || undefined,
            registeredTo: filters.registeredTo || undefined,
            ...sortQuery(filters.sort)
        }
    })
    return parse(CoilsResponseSchema, data)
}

// The coil with its consumptions, its next order and its log, for its detail and its editing
export async function getCoilDetail(id: number) {
    const { data } = await api.get(`/api/coils/${id}`)
    return parse(CoilDetailResponseSchema, data).data
}

export async function createCoil(coil: NewCoilInput) {
    const { data } = await api.post("/api/coils", coil)
    return parse(CoilResponseSchema, data).data
}

export async function updateCoil(id: number, coil: EditCoilInput) {
    await api.put(`/api/coils/${id}`, coil)
}

export async function deactivateCoil(id: number, reason: string) {
    await api.patch(`/api/coils/${id}/deactivate`, { reason })
}

export async function reactivateCoil(id: number) {
    await api.patch(`/api/coils/${id}/reactivate`)
}

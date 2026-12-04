import { parse } from "valibot"
import {
    CoilResponseSchema,
    CoilsResponseSchema,
    type CoilStatus,
    type EditCoilInput,
    type NewCoilInput
} from "../types/coil"
import { CoilDetailResponseSchema } from "../types/coilDetail"
import { api } from "./api"

export type CoilFilters = {
    page: number
    status?: CoilStatus
    materialId?: number
    search?: string
    registeredFrom?: string
    registeredTo?: string
}

export async function getCoils(filters: CoilFilters) {
    const { data } = await api.get("/api/coils", {
        params: {
            page: filters.page,
            status: filters.status,
            materialId: filters.materialId,
            search: filters.search || undefined,
            registeredFrom: filters.registeredFrom || undefined,
            registeredTo: filters.registeredTo || undefined
        }
    })
    return parse(CoilsResponseSchema, data)
}

export async function getCoilById(id: number) {
    const { data } = await api.get(`/api/coils/${id}`)
    return parse(CoilResponseSchema, data).data
}

// The coil with its consumptions, its next order and its log, for its detail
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

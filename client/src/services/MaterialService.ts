import { parse } from "valibot"
import {
    MaterialResponseSchema,
    MaterialsResponseSchema,
    type Material,
    type MaterialInput
} from "../types"
import { sortQuery, type ListSort } from "../utils/sort"
import { api } from "./api"

type GetMaterialsOptions = {
    page: number
    limit?: number
    includeInactive: boolean
    search?: string
    sort?: ListSort
}

export async function getMaterials({
    page,
    limit,
    includeInactive,
    search,
    sort
}: GetMaterialsOptions) {
    const { data } = await api.get("/api/materials", {
        params: {
            page,
            limit,
            includeInactive: includeInactive ? "true" : undefined,
            search: search || undefined,
            ...sortQuery(sort)
        }
    })
    return parse(MaterialsResponseSchema, data)
}

export async function getMaterialById(id: number) {
    const { data } = await api.get(`/api/materials/${id}`)
    return parse(MaterialResponseSchema, data).data
}

export async function createMaterial(material: MaterialInput) {
    const { data } = await api.post("/api/materials", material)
    return parse(MaterialResponseSchema, data).data
}

export async function updateMaterial(id: number, material: MaterialInput) {
    await api.put(`/api/materials/${id}`, material)
}

// Every material, for a list to choose from. The API gives up to 100 per page
export async function getAllMaterials({ includeInactive }: { includeInactive: boolean }) {
    const materials: Material[] = []
    let page = 1
    let totalPages = 1
    do {
        const { data } = await api.get("/api/materials", {
            params: { page, limit: 100, includeInactive: includeInactive ? "true" : undefined }
        })
        const result = parse(MaterialsResponseSchema, data)
        materials.push(...result.data)
        totalPages = result.meta.totalPages
        page++
    } while (page <= totalPages)
    return materials
}

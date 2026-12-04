import { parse } from "valibot"
import { DieResponseSchema, DiesResponseSchema, type Die, type DieInput } from "../types/die"
import { sortQuery, type ListSort } from "../utils/sort"
import { api } from "./api"

type GetDiesOptions = {
    page: number
    includeInactive: boolean
    search?: string
    sort?: ListSort
    limit?: number
}

export async function getDies({ page, includeInactive, search, limit, sort }: GetDiesOptions) {
    const { data } = await api.get("/api/dies", {
        params: {
            page,
            limit,
            includeInactive: includeInactive ? "true" : undefined,
            search: search || undefined,
            ...sortQuery(sort)
        }
    })
    return parse(DiesResponseSchema, data)
}

// Every active die, page by page, for the part number form
export async function getAllActiveDies() {
    const dies: Die[] = []
    let page = 1
    let totalPages = 1
    do {
        const result = await getDies({ page, includeInactive: false, limit: 100 })
        dies.push(...result.data)
        totalPages = result.meta.totalPages
        page++
    } while (page <= totalPages)
    return dies
}

export async function getDieById(id: number) {
    const { data } = await api.get(`/api/dies/${id}`)
    return parse(DieResponseSchema, data).data
}

export async function createDie(die: DieInput) {
    const { data } = await api.post("/api/dies", die)
    return parse(DieResponseSchema, data).data
}

export async function updateDie(id: number, die: DieInput) {
    await api.put(`/api/dies/${id}`, die)
}

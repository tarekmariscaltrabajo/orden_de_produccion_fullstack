import { parse } from "valibot"
import { DieResponseSchema, DiesResponseSchema, type DieInput } from "../types/die"
import { api } from "./api"

type GetDiesOptions = {
    page: number
    includeInactive: boolean
    search?: string
}

export async function getDies({ page, includeInactive, search }: GetDiesOptions) {
    const { data } = await api.get("/api/dies", {
        params: {
            page,
            includeInactive: includeInactive ? "true" : undefined,
            search: search || undefined
        }
    })
    return parse(DiesResponseSchema, data)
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

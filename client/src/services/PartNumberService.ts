import { parse } from "valibot"
import {
    PartNumberResponseSchema,
    PartNumbersResponseSchema,
    type PartNumberInput
} from "../types/partNumber"
import { sortQuery, type ListSort } from "../utils/sort"
import { api } from "./api"

type GetPartNumbersOptions = {
    page: number
    limit?: number
    includeInactive: boolean
    search?: string
    sort?: ListSort
}

export async function getPartNumbers({
    page,
    limit,
    includeInactive,
    search,
    sort
}: GetPartNumbersOptions) {
    const { data } = await api.get("/api/part-numbers", {
        params: {
            page,
            limit,
            includeInactive: includeInactive ? "true" : undefined,
            search: search || undefined,
            ...sortQuery(sort)
        }
    })
    return parse(PartNumbersResponseSchema, data)
}

export async function getPartNumberById(id: number) {
    const { data } = await api.get(`/api/part-numbers/${id}`)
    return parse(PartNumberResponseSchema, data).data
}

export async function createPartNumber(partNumber: PartNumberInput) {
    const { data } = await api.post("/api/part-numbers", partNumber)
    return parse(PartNumberResponseSchema, data).data
}

export async function updatePartNumber(id: number, partNumber: PartNumberInput) {
    await api.put(`/api/part-numbers/${id}`, partNumber)
}

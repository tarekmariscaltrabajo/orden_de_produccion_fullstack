import { parse } from "valibot"
import {
    PressDetailResponseSchema,
    PressesResponseSchema,
    PressResponseSchema,
    type PressInput
} from "../types/press"
import { api } from "./api"

// Every press at once: the API has no pages for them
export async function getPresses({ includeInactive }: { includeInactive: boolean }) {
    const { data } = await api.get("/api/presses", {
        params: { includeInactive: includeInactive ? "true" : undefined }
    })
    return parse(PressesResponseSchema, data).data
}

export async function getPressById(id: number) {
    const { data } = await api.get(`/api/presses/${id}`)
    return parse(PressDetailResponseSchema, data).data
}

export async function createPress(press: PressInput) {
    const { data } = await api.post("/api/presses", press)
    return parse(PressResponseSchema, data).data
}

export async function updatePress(id: number, press: PressInput) {
    await api.put(`/api/presses/${id}`, press)
}

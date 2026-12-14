import { parse } from "valibot"
import { RoleResponseSchema, RolesResponseSchema, type RoleInput } from "../types/role"
import { api } from "./api"

export async function getRoles(includeInactive = false) {
    const { data } = await api.get("/api/roles", {
        params: { includeInactive: includeInactive ? "true" : undefined }
    })
    return parse(RolesResponseSchema, data).data
}

export async function getRoleById(id: number) {
    const { data } = await api.get(`/api/roles/${id}`)
    return parse(RoleResponseSchema, data).data
}

export async function createRole(role: RoleInput) {
    await api.post("/api/roles", role)
}

export async function updateRole(id: number, role: RoleInput & { isActive: boolean }) {
    await api.put(`/api/roles/${id}`, role)
}

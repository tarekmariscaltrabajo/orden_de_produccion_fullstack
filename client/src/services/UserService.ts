import { parse } from "valibot"
import {
    RolesResponseSchema,
    SavedUserResponseSchema,
    UserResponseSchema,
    UsersResponseSchema,
    type SavedUser,
    type UserInput
} from "../types/user"
import { sortQuery, type ListSort } from "../utils/sort"
import { api } from "./api"

type GetUsersOptions = {
    page: number
    limit?: number
    includeInactive: boolean
    search?: string
    sort?: ListSort
}

export async function getUsers({ page, limit, includeInactive, search, sort }: GetUsersOptions) {
    const { data } = await api.get("/api/users", {
        params: {
            page,
            limit,
            includeInactive: includeInactive ? "true" : undefined,
            search: search || undefined,
            ...sortQuery(sort)
        }
    })
    return parse(UsersResponseSchema, data)
}

export async function getUserById(id: number) {
    const { data } = await api.get(`/api/users/${id}`)
    return parse(UserResponseSchema, data).data
}

export async function getRoles() {
    const { data } = await api.get("/api/roles")
    return parse(RolesResponseSchema, data).data
}

// The user as it was saved, and the temporary PIN or password if it gave them one
function savedUser(body: unknown): SavedUser {
    const { data, temporarySecret } = parse(SavedUserResponseSchema, body)
    return { user: data, temporarySecret }
}

export async function createUser(user: UserInput) {
    const { data } = await api.post("/api/users", user)
    return savedUser(data)
}

export async function updateUser(id: number, user: UserInput & { isActive: boolean }) {
    const { data } = await api.put(`/api/users/${id}`, user)
    return savedUser(data)
}

export async function resetSecret(id: number) {
    const { data } = await api.patch(`/api/users/${id}/reset-secret`)
    return savedUser(data)
}

import { parse } from "valibot"
import {
    SavedUserResponseSchema,
    UserResponseSchema,
    UsersResponseSchema,
    type SavedUser,
    type User,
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

// Every user, the inactive too, for a list to choose from. The API gives up to 100 per page
export async function getAllUsers() {
    const users: User[] = []
    let page = 1
    let totalPages = 1
    do {
        const result = await getUsers({ page, includeInactive: true, limit: 100 })
        users.push(...result.data)
        totalPages = result.meta.totalPages
        page++
    } while (page <= totalPages)
    return users
}

export async function getUserById(id: number) {
    const { data } = await api.get(`/api/users/${id}`)
    return parse(UserResponseSchema, data).data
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

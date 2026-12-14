import { parse } from "valibot"
import { ChangesResponseSchema, type ChangeFilters } from "../types/change"
import { api } from "./api"

export async function getChanges(filters: ChangeFilters) {
    const { data } = await api.get("/api/change-log", {
        params: {
            page: filters.page,
            limit: filters.limit,
            search: filters.search || undefined,
            userId: filters.userId,
            entity: filters.entity,
            dateFrom: filters.dateFrom || undefined,
            dateTo: filters.dateTo || undefined
        }
    })
    return parse(ChangesResponseSchema, data)
}

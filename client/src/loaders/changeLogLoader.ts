import type { LoaderFunctionArgs } from "react-router"
import { getChanges } from "../services/ChangeLogService"
import { getUsers } from "../services/UserService"
import { CHANGE_ENTITIES, type ChangeEntity, type ChangeFilters } from "../types/change"
import {
    daysFrom,
    pageFrom,
    pageSizeFrom,
    redirectPastLastPage,
    wholeNumberFrom
} from "../utils/address"

// Reads the filters from the address. A value the API would reject is left out instead
function readFilters(url: URL): ChangeFilters {
    const params = url.searchParams
    const entity = params.get("que") ?? ""
    const days = daysFrom(params)
    return {
        page: pageFrom(url),
        limit: pageSizeFrom(url),
        search: (params.get("buscar") ?? "").trim().slice(0, 100),
        userId: wholeNumberFrom(params.get("persona")),
        entity: (CHANGE_ENTITIES as readonly string[]).includes(entity)
            ? (entity as ChangeEntity)
            : undefined,
        dateFrom: days.from,
        dateTo: days.to
    }
}

export async function changeLogLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const filters = readFilters(url)
    // Inactive users too: what they did stays
    const [changes, users] = await Promise.all([
        getChanges(filters),
        getUsers({ page: 1, limit: 100, includeInactive: true })
    ])
    redirectPastLastPage(url, changes.meta)
    return { changes, users: users.data, filters }
}

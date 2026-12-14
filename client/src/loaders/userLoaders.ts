import type { LoaderFunctionArgs } from "react-router"
import { getMe } from "../services/AuthService"
import { getRoleById, getRoles } from "../services/RoleService"
import { getUserById, getUsers } from "../services/UserService"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { readSort, userSortColumns } from "../utils/sort"

export async function usersLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = pageFrom(url)
    const limit = pageSizeFrom(url)
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 80 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 80)
    const sort = readSort(url, userSortColumns)

    const [users, roles] = await Promise.all([
        getUsers({ page, limit, includeInactive, search, sort }),
        getRoles()
    ])
    redirectPastLastPage(url, users.meta)
    return { users, roles, includeInactive, search, sort }
}

// isMe: some changes to their own user would put them out of the app
export async function editUserLoader({ params }: LoaderFunctionArgs) {
    // First the API's own answer, which sends whoever is not signed in to the sign-in screen
    const [user, roles] = await Promise.all([getUserById(idFrom(params.id)), getRoles()])
    const me = await getMe()
    // Somebody inactive can still have a role that was deactivated later
    if (!roles.some((role) => role.id === user.role.id)) {
        roles.push(await getRoleById(user.role.id))
    }
    const admins = roles.find((role) => role.isAdmin)?.userCount ?? 0
    return {
        user,
        roles,
        isMe: me.id === user.id,
        isLastAdmin: user.role.isAdmin && user.isActive && admins === 1
    }
}

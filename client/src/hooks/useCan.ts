import { useRouteLoaderData } from "react-router"
import type { layoutLoader } from "../loaders/authLoaders"
import type { Permission } from "../types/user"

// What the person who is in can do, to show only that. The server checks it again. While
// nobody is known, like without connection, nothing that changes something shows
export function useCan() {
    const layout = useRouteLoaderData<typeof layoutLoader>("app")
    const permissions = layout?.user?.role.permissions
    return (permission: Permission) => permissions?.includes(permission) ?? false
}

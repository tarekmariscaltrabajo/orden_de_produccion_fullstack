import { redirect, type LoaderFunctionArgs } from "react-router"
import { getRoleById, getRoles } from "../services/RoleService"
import { idFrom } from "../utils/address"

export async function rolesLoader({ request }: LoaderFunctionArgs) {
    const includeInactive = new URL(request.url).searchParams.get("inactivos") === "1"
    return { roles: await getRoles(includeInactive), includeInactive }
}

// The administrator's role does not change: opened by its address, it goes back to the table
export async function editRoleLoader({ params }: LoaderFunctionArgs) {
    const role = await getRoleById(idFrom(params.id))
    if (role.isAdmin) throw redirect("/administracion/roles")
    return { role }
}

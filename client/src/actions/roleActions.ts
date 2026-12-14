import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import { createRole, getRoleById, updateRole } from "../services/RoleService"
import { RoleFieldsSchema } from "../types/role"
import { idFrom } from "../utils/address"
import { problemsOf } from "../utils/apiError"

export type RoleFormErrors = { name?: string[] }
type RoleAnswer = { errors?: RoleFormErrors; conflict?: string }

const readForm = (formData: FormData) =>
    safeParse(RoleFieldsSchema, {
        name: formData.get("name") ?? "",
        permissions: formData.getAll("permissions")
    })

// Back to the table, where the change shows, with the inactive roles if they were there
const backToTable = (request: Request) =>
    redirect(`/administracion/roles${new URL(request.url).search}`)

// What the server turns down that the form could not know
function serverAnswer(error: unknown): RoleAnswer {
    const response = isAxiosError(error) ? error.response : undefined
    if (response?.status !== 409) throw error
    return problemsOf(error)[0]?.path === "name"
        ? { errors: { name: ["Ya hay un rol con ese nombre."] } }
        : { conflict: "Alguien activo tiene este rol. Ponle otro antes de desactivarlo." }
}

export async function newRoleAction({
    request
}: ActionFunctionArgs): Promise<Response | RoleAnswer> {
    const result = readForm(await request.formData())
    if (!result.success) return { errors: flatten(result.issues).nested as RoleFormErrors }
    try {
        await createRole(result.output)
        return backToTable(request)
    } catch (error) {
        return serverAnswer(error)
    }
}

// The edit form saves the role, and its other button activates or deactivates it
export async function editRoleAction({
    request,
    params
}: ActionFunctionArgs): Promise<Response | RoleAnswer> {
    const id = idFrom(params.id)
    const formData = await request.formData()
    const intent = formData.get("intent")
    try {
        const { name, permissions, isActive } = await getRoleById(id)
        if (intent === "activate" || intent === "deactivate") {
            await updateRole(id, { name, permissions, isActive: intent === "activate" })
            return backToTable(request)
        }
        const result = readForm(formData)
        if (!result.success) return { errors: flatten(result.issues).nested as RoleFormErrors }
        await updateRole(id, { ...result.output, isActive })
        return backToTable(request)
    } catch (error) {
        return serverAnswer(error)
    }
}

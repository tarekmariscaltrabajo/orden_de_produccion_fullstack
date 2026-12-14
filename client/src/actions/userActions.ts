import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import { flatten, safeParse } from "valibot"
import type { UserFormErrors } from "../components/UserForm"
import { createUser, getUserById, resetSecret, updateUser } from "../services/UserService"
import { UserFieldsSchema, type SavedUser } from "../types/user"
import { idFrom } from "../utils/address"
import { problemsOf } from "../utils/apiError"

type UserAnswer = { saved?: SavedUser; errors?: UserFormErrors; conflict?: string }

const LAST_ADMIN =
    "Es el único administrador activo. Dale ese rol a alguien más antes de cambiar este usuario."

// What the server turns down that the form could not know
function serverAnswer(error: unknown): UserAnswer {
    const response = isAxiosError(error) ? error.response : undefined
    const [problem] = problemsOf(error)
    if (response?.status === 409) {
        if (problem?.path === "username") {
            return { errors: { username: ["Ya existe alguien con ese usuario."] } }
        }
        if (problem?.code === "user_inactive") {
            return { conflict: "Está inactivo: actívalo antes de darle acceso." }
        }
        return { conflict: LAST_ADMIN }
    }
    if (response?.status === 400 && problem?.path === "roleId") {
        const message =
            problem.code === "role_inactive"
                ? "Ese rol está inactivo. Elige otro y guarda."
                : "Ese rol ya no existe. Recarga la página."
        return { errors: { roleId: [message] } }
    }
    throw error
}

export async function newUserAction({ request }: ActionFunctionArgs): Promise<UserAnswer> {
    const result = safeParse(UserFieldsSchema, Object.fromEntries(await request.formData()))
    if (!result.success) {
        return { errors: flatten(result.issues).nested as UserFormErrors }
    }
    try {
        return { saved: await createUser(result.output) }
    } catch (error) {
        return serverAnswer(error)
    }
}

// The edit screen sends three things: the form, a new PIN, and activating or deactivating
export async function editUserAction({
    request,
    params
}: ActionFunctionArgs): Promise<Response | UserAnswer> {
    const id = idFrom(params.id)
    const formData = Object.fromEntries(await request.formData())

    try {
        if (formData.intent === "reset") return { saved: await resetSecret(id) }

        const { username, name, role, isActive } = await getUserById(id)
        if (formData.intent === "activate" || formData.intent === "deactivate") {
            await updateUser(id, {
                username,
                name,
                roleId: role.id,
                isActive: formData.intent === "activate"
            })
            return {}
        }

        const result = safeParse(UserFieldsSchema, formData)
        if (!result.success) {
            return { errors: flatten(result.issues).nested as UserFormErrors }
        }
        const saved = await updateUser(id, { ...result.output, isActive })
        // A temporary password is shown only now: stay, so it can be handed over
        return saved.temporarySecret ? { saved } : redirect("/administracion/usuarios")
    } catch (error) {
        return serverAnswer(error)
    }
}

import { isAxiosError } from "axios"
import { redirect, type ActionFunctionArgs } from "react-router"
import type { Wait } from "../hooks/useCountdown"
import { chooseSecret, signIn, signOut } from "../services/AuthService"
import { isEasyPin, isPin, MIN_PASSWORD, type SignedInUser } from "../types/user"
import { problemsOf, type ErrorMessages } from "../utils/apiError"
import { returnPath, signInPath, startShift, tellOtherTabs } from "../utils/session"

// The fields to mark in red, and the one line that says why. After too many tries, who has to
// wait and how long
export type SignInError = {
    message: string
    fields: ("username" | "secret")[]
    wait?: Wait & { username: string }
}

function failureMessage(error: unknown) {
    return isAxiosError(error) && !error.response
        ? "Sin conexión con el servidor. Intenta de nuevo."
        : "El servidor no pudo responder. Intenta de nuevo."
}

// Where the screen they came from takes them. Only an administrator can go back to
// Administración: anyone else starts at the home screen
function destination(request: Request, user: SignedInUser) {
    const from = returnPath(new URL(request.url))
    return from.startsWith("/administracion") && !user.role.isAdmin ? "/" : from
}

export async function signInAction({
    request
}: ActionFunctionArgs): Promise<Response | { error: SignInError }> {
    const formData = await request.formData()
    const username = String(formData.get("username") ?? "").trim()
    const secret = String(formData.get("secret") ?? "")
    const withPassword = formData.get("with") === "password"

    if (!username) return { error: { message: "Escribe tu usuario.", fields: ["username"] } }
    if (withPassword ? !secret : !isPin(secret)) {
        const message = withPassword ? "Escribe tu contraseña." : "Escribe los 4 números de tu PIN."
        return { error: { message, fields: ["secret"] } }
    }

    try {
        const user = await signIn(username, secret)
        startShift()
        tellOtherTabs()
        // The next screen's loader takes whoever has a temporary PIN to pick their own
        return redirect(destination(request, user))
    } catch (error) {
        const status = isAxiosError(error) ? error.response?.status : undefined
        // 400 is a username no user could have, like one with spaces
        if (status === 401 || status === 400) {
            return {
                error: {
                    message: `Usuario o ${withPassword ? "contraseña" : "PIN"} incorrectos.`,
                    fields: ["username", "secret"]
                }
            }
        }
        if (status === 429) {
            const seconds = Number(isAxiosError(error) && error.response?.data?.waitSeconds) || 0
            const until = Date.now() + seconds * 1000
            return {
                error: {
                    message: "Demasiados intentos. Espera unos minutos.",
                    fields: ["secret"],
                    wait: seconds > 0 ? { seconds, until, username } : undefined
                }
            }
        }
        return { error: { message: failureMessage(error), fields: [] } }
    }
}

// What is wrong with the PIN or password somebody picks, if anything: the server's own rules,
// plus writing it twice
function secretProblem(secret: string, repeated: string, isAdmin: boolean) {
    if (isAdmin) {
        if (secret.length < MIN_PASSWORD) {
            return `La contraseña lleva al menos ${MIN_PASSWORD} caracteres.`
        }
        return secret === repeated ? null : "Las dos contraseñas no son iguales."
    }
    if (!isPin(secret) || !isPin(repeated)) return "Escribe los 4 números, dos veces."
    if (secret !== repeated) return "Los dos PIN no son iguales."
    return isEasyPin(secret) ? "Ese PIN es muy fácil. Elige otro." : null
}

const serverProblems: ErrorMessages = {
    secret_is_the_temporary: "Elige uno distinto al temporal."
}

export async function chooseSecretAction({
    request
}: ActionFunctionArgs): Promise<Response | { error: string }> {
    const formData = await request.formData()
    const secret = String(formData.get("secret") ?? "")
    const repeated = String(formData.get("repeated") ?? "")
    const problem = secretProblem(secret, repeated, formData.get("with") === "password")
    if (problem) return { error: problem }

    try {
        return redirect(destination(request, await chooseSecret(secret)))
    } catch (error) {
        const response = isAxiosError(error) ? error.response : undefined
        // Their session ended meanwhile, or somebody already picked it in another tab
        if (response?.status === 401 || response?.status === 409) return redirect("/entrar")
        const [problem] = problemsOf(error)
        const known = serverProblems[problem?.code]
        return { error: known ?? failureMessage(error) }
    }
}

// Changing person: the one who was in leaves right away, and the next one comes back to the
// same screen
export async function signOutAction({ request }: ActionFunctionArgs) {
    const from = returnPath(new URL(request.url))
    await signOut()
    tellOtherTabs()
    const [pathname, search] = from.split(/(?=\?)/)
    return redirect(signInPath({ pathname, search: search ?? "" }))
}

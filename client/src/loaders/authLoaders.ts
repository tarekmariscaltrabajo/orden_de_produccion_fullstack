import { isAxiosError } from "axios"
import { redirect, type LoaderFunctionArgs } from "react-router"
import { getMe } from "../services/AuthService"
import type { SignedInUser } from "../types/user"
import { returnPath, signInPath } from "../utils/session"

const choosePath = (from: string) =>
    from === "/" ? "/entrar/elegir" : `/entrar/elegir?volver=${encodeURIComponent(from)}`

// Who is in, for the menu. Without anybody it goes to the sign-in screen. If the server does
// not answer, the menu stays without a name and the screen inside says what happened
export async function layoutLoader({
    request
}: LoaderFunctionArgs): Promise<{ user: SignedInUser | null }> {
    const url = new URL(request.url)
    try {
        const user = await getMe()
        if (user.mustChangeSecret) throw redirect(choosePath(url.pathname + url.search))
        return { user }
    } catch (error) {
        if (error instanceof Response) throw error
        if (isAxiosError(error) && error.response?.status === 401) {
            throw redirect(signInPath(url))
        }
        return { user: null }
    }
}

// The sign-in screen is for whoever is not in yet: opened by hand, it goes on to the app
export async function signInLoader({ request }: LoaderFunctionArgs) {
    const from = returnPath(new URL(request.url))
    const user = await getMe().catch(() => null)
    if (user) throw redirect(user.mustChangeSecret ? choosePath(from) : from)
    return null
}

// Picking a PIN is for whoever came in with a temporary one
export async function chooseSecretLoader({ request }: LoaderFunctionArgs) {
    const from = returnPath(new URL(request.url))
    const user = await getMe().catch((error) => {
        if (isAxiosError(error) && error.response?.status === 401) {
            const [pathname, search] = from.split(/(?=\?)/)
            throw redirect(signInPath({ pathname, search: search ?? "" }))
        }
        throw error
    })
    if (!user.mustChangeSecret) throw redirect(from)
    return { user }
}

// Signing out has no screen of its own: opened by hand, or tried again after it failed, it goes
// back to the screen they came from
export function signOutLoader({ request }: LoaderFunctionArgs) {
    return redirect(returnPath(new URL(request.url)))
}

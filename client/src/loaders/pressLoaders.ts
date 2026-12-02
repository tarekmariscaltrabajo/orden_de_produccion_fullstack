import type { LoaderFunctionArgs } from "react-router"
import { getPressById, getPresses } from "../services/PressService"

export async function pressesLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const includeInactive = url.searchParams.get("inactivos") === "1"

    const presses = await getPresses({ includeInactive })
    return { presses, includeInactive }
}

export async function editPressLoader({ params }: LoaderFunctionArgs) {
    return getPressById(Number(params.id))
}

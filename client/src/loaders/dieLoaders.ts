import type { LoaderFunctionArgs } from "react-router"
import { getDieById, getDies } from "../services/DieService"

export async function diesLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = Number(url.searchParams.get("pagina")) || 1
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 80 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 80)

    const dies = await getDies({ page, includeInactive, search })
    return { dies, includeInactive, search }
}

export async function editDieLoader({ params }: LoaderFunctionArgs) {
    return getDieById(Number(params.id))
}

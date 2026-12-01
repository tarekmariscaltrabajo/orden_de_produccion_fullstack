import type { LoaderFunctionArgs } from "react-router"
import { getPartNumberById, getPartNumbers } from "../services/PartNumberService"

export async function partNumbersLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = Number(url.searchParams.get("pagina")) || 1
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 50 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 50)

    const partNumbers = await getPartNumbers({ page, includeInactive, search })
    return { partNumbers, includeInactive, search }
}

export async function editPartNumberLoader({ params }: LoaderFunctionArgs) {
    return getPartNumberById(Number(params.id))
}

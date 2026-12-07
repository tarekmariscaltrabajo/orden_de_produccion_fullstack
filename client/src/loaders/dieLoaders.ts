import type { LoaderFunctionArgs } from "react-router"
import { getDieById, getDies } from "../services/DieService"
import { getPresses } from "../services/PressService"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { dieSortColumns, readSort } from "../utils/sort"

export async function diesLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = pageFrom(url)
    const limit = pageSizeFrom(url)
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 80 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 80)
    const sort = readSort(url, dieSortColumns)

    // The active presses, for the new die form
    const [dies, presses] = await Promise.all([
        getDies({ page, limit, includeInactive, search, sort }),
        getPresses({ includeInactive: false })
    ])
    redirectPastLastPage(url, dies.meta)
    return { dies, presses, includeInactive, search, sort }
}

export async function editDieLoader({ params }: LoaderFunctionArgs) {
    const [die, presses] = await Promise.all([
        getDieById(idFrom(params.id)),
        getPresses({ includeInactive: false })
    ])
    return { die, presses }
}

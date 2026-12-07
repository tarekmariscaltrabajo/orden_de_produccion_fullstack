import type { LoaderFunctionArgs } from "react-router"
import { getAllActiveDies, getDieById } from "../services/DieService"
import { getPartNumberById, getPartNumbers } from "../services/PartNumberService"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { partNumberSortColumns, readSort } from "../utils/sort"

export async function partNumbersLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const page = pageFrom(url)
    const limit = pageSizeFrom(url)
    const includeInactive = url.searchParams.get("inactivos") === "1"
    // The API rejects more than 50 characters: cut a longer search from the address instead
    const search = (url.searchParams.get("buscar") ?? "").trim().slice(0, 50)
    const sort = readSort(url, partNumberSortColumns)

    const [partNumbers, dies] = await Promise.all([
        getPartNumbers({ page, limit, includeInactive, search, sort }),
        getAllActiveDies()
    ])
    redirectPastLastPage(url, partNumbers.meta)
    return { partNumbers, dies, includeInactive, search, sort }
}

export async function editPartNumberLoader({ params }: LoaderFunctionArgs) {
    const [partNumber, dies] = await Promise.all([
        getPartNumberById(idFrom(params.id)),
        getAllActiveDies()
    ])
    // A part number keeps its die even after that die is deactivated
    if (partNumber.dieId !== null && !dies.some((die) => die.id === partNumber.dieId)) {
        dies.unshift(await getDieById(partNumber.dieId))
    }
    return { partNumber, dies }
}

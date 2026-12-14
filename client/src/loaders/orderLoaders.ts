import { isAxiosError } from "axios"
import type { LoaderFunctionArgs } from "react-router"
import { getAllActiveDies } from "../services/DieService"
import { getPresses } from "../services/PressService"
import {
    getCoilForOrder,
    getCoilOptions,
    getOrderById,
    getOrderByNumber,
    getOrders,
    previewOrder
} from "../services/OrderService"
import {
    daysFrom,
    wholeNumberFrom,
    idFrom,
    pageFrom,
    pageSizeFrom,
    redirectPastLastPage
} from "../utils/address"
import type { Die } from "../types/die"
import { ORDER_STATUSES, type OrderStatus, type Shift } from "../types/order"
import { problemsOf } from "../utils/apiError"
import { orderSortColumns, readSort } from "../utils/sort"

// The positions a die needs a part number in, as the server checks them
const positionsOf = (die: Die) => (die.kind === "LR" ? ["left", "right"] : ["center"])

// A die an order can use: active part numbers in every position, and an active press
export function usableDie(die: Die) {
    const active = die.partNumbers.filter((part) => part.isActive)
    return (
        positionsOf(die).every((position) => active.some((part) => part.position === position)) &&
        die.presses.some((press) => press.isActive)
    )
}

// Reads the filters from the address. A value the API would reject is left out instead,
// so a hand-edited address shows the list rather than an error
function readFilters(url: URL) {
    const params = url.searchParams
    const status = params.get("estado") ?? ""
    const days = daysFrom(params)

    return {
        page: pageFrom(url),
        limit: pageSizeFrom(url),
        status: (ORDER_STATUSES as readonly string[]).includes(status)
            ? (status as OrderStatus)
            : undefined,
        search: (params.get("buscar") ?? "").trim().slice(0, 50),
        pressId: wholeNumberFrom(params.get("prensa")),
        dateFrom: days.from,
        dateTo: days.to,
        sort: readSort(url, orderSortColumns)
    }
}

export async function ordersLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const filters = readFilters(url)
    // Inactive presses too: older orders ran on them
    const [orders, presses] = await Promise.all([
        getOrders(filters),
        getPresses({ includeInactive: true })
    ])
    redirectPastLastPage(url, orders.meta)
    return { orders, presses, filters }
}

export async function orderLoader({ params }: LoaderFunctionArgs) {
    return getOrderById(idFrom(params.id))
}

export async function newOrderLoader() {
    const dies = await getAllActiveDies()
    return { dies: dies.filter(usableDie) }
}

// The coils the folio field suggests for what is typed. Never throws: it answers a fetcher,
// and an error would replace the whole form. A failed search just suggests nothing
export async function coilOptionsLoader({ request }: LoaderFunctionArgs) {
    const params = new URL(request.url).searchParams
    const search = (params.get("search") ?? "").trim().slice(0, 50)
    try {
        return {
            search,
            options: await getCoilOptions(search, wholeNumberFrom(params.get("dieId")))
        }
    } catch {
        return { search, options: [] }
    }
}

// Whether the number typed in the form is free, or the order that has it. Never throws, as below
export async function orderNumberLoader({ request }: LoaderFunctionArgs) {
    const number = wholeNumberFrom(new URL(request.url).searchParams.get("numero"))
    if (number === undefined) return { state: "invalid" as const }
    try {
        const order = await getOrderByNumber(number)
        return order
            ? { state: "taken" as const, number, order }
            : { state: "free" as const, number }
    } catch {
        return { state: "failed" as const, number }
    }
}

// What the folio typed in the form gives: the coil and whether it can be used. Never throws:
// it answers a fetcher, and an error would replace the whole form
export async function coilForOrderLoader({ request }: LoaderFunctionArgs) {
    const params = new URL(request.url).searchParams
    const folio = wholeNumberFrom(params.get("folio"))
    if (folio === undefined) return { state: "invalid" as const }
    try {
        const check = await getCoilForOrder(folio, wholeNumberFrom(params.get("dieId")))
        return { state: "found" as const, folio, check }
    } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) {
            return { state: "notFound" as const, folio }
        }
        return { state: "failed" as const, folio }
    }
}

// The order as the server would save it, for the panel next to the form. Never throws, as above
export async function orderPreviewLoader({ request }: LoaderFunctionArgs) {
    const params = new URL(request.url).searchParams
    const dieId = wholeNumberFrom(params.get("dieId"))
    const pressId = wholeNumberFrom(params.get("pressId"))
    const shift = Number(params.get("shift"))
    const coilFolio = wholeNumberFrom(params.get("coilFolio"))
    if (!dieId || !pressId || !coilFolio || (shift !== 1 && shift !== 2)) {
        return { state: "incomplete" as const }
    }
    try {
        const plan = await previewOrder({ dieId, pressId, shift: shift as Shift, coilFolio })
        return { state: "ready" as const, plan }
    } catch (error) {
        // Only 400 and 409 are about the order. Anything else, like the server failing, says
        // nothing of the coil
        const status = isAxiosError(error) ? error.response?.status : undefined
        const [problem] = problemsOf(error)
        if (problem && (status === 400 || status === 409)) {
            return { state: "rejected" as const, problem }
        }
        return { state: "failed" as const }
    }
}

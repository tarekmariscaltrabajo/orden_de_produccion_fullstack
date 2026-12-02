import { isAxiosError } from "axios"
import type { LoaderFunctionArgs } from "react-router"
import { getAllActiveDies } from "../services/DieService"
import { getCoilForOrder, getCoilOptions, previewOrder } from "../services/OrderService"
import type { Die } from "../types/die"
import { CoilProblemSchema, type Shift } from "../types/order"
import { is } from "valibot"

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

export async function newOrderLoader() {
    const dies = await getAllActiveDies()
    return { dies: dies.filter(usableDie) }
}

const wholeNumber = (value: string | null) =>
    value && /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2147483647 ? Number(value) : undefined

// The coils the folio field suggests for what is typed. Never throws: it answers a fetcher,
// and an error would replace the whole form. A failed search just suggests nothing
export async function coilOptionsLoader({ request }: LoaderFunctionArgs) {
    const params = new URL(request.url).searchParams
    const search = (params.get("search") ?? "").trim().slice(0, 50)
    try {
        return { search, options: await getCoilOptions(search, wholeNumber(params.get("dieId"))) }
    } catch {
        return { search, options: [] }
    }
}

// What the folio typed in the form gives: the coil and whether it can be used. Never throws:
// it answers a fetcher, and an error would replace the whole form
export async function coilForOrderLoader({ request }: LoaderFunctionArgs) {
    const params = new URL(request.url).searchParams
    const folio = wholeNumber(params.get("folio"))
    if (folio === undefined) return { state: "invalid" as const }
    try {
        const check = await getCoilForOrder(folio, wholeNumber(params.get("dieId")))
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
    const dieId = wholeNumber(params.get("dieId"))
    const pressId = wholeNumber(params.get("pressId"))
    const shift = Number(params.get("shift"))
    const coilFolio = wholeNumber(params.get("coilFolio"))
    if (!dieId || !pressId || !coilFolio || (shift !== 1 && shift !== 2)) {
        return { state: "incomplete" as const }
    }
    try {
        const plan = await previewOrder({ dieId, pressId, shift: shift as Shift, coilFolio })
        return { state: "ready" as const, plan }
    } catch (error) {
        const problem = isAxiosError(error) ? error.response?.data?.errors?.[0] : undefined
        if (is(CoilProblemSchema, problem)) {
            return { state: "rejected" as const, problem }
        }
        return { state: "failed" as const }
    }
}

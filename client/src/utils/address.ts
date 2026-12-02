import { redirect } from "react-router"

// The API takes pages from 1 to this
const MAX_PAGE = 1_000_000

// The record id in the address. Only plain digits count: Number() would also read "016", "0x10"
// or "1e3", and open another record at an address that is not its own. Anything else becomes
// NaN, which the API answers with a 400: the "not found" card
export function idFrom(value: string | undefined): number {
    return value !== undefined && /^[1-9]\d{0,14}$/.test(value) ? Number(value) : NaN
}

// The list page in the address. A page the API would reject (0, -1, 1.5, letters) is page 1
// instead, so a hand-edited address shows the list rather than an error
export function pageFrom(url: URL): number {
    const value = url.searchParams.get("pagina") ?? ""
    return /^[1-9]\d{0,6}$/.test(value) && Number(value) <= MAX_PAGE ? Number(value) : 1
}

// A page past the last one comes back empty and the list would say there is nothing at all.
// Go to the last page instead, keeping the other filters
export function redirectPastLastPage(url: URL, meta: { page: number; totalPages: number }) {
    if (meta.totalPages > 0 && meta.page > meta.totalPages) {
        url.searchParams.set("pagina", String(meta.totalPages))
        throw redirect(`${url.pathname}?${url.searchParams}`)
    }
}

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

// The rows a list page can show. The first is the usual one, which the address leaves out
export const PAGE_SIZES = [20, 50, 100] as const
export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0]

// The rows per page in the address. Anything but one of the sizes is the usual one
export function pageSizeFrom(url: URL): number {
    const value = Number(url.searchParams.get("filas"))
    return (PAGE_SIZES as readonly number[]).includes(value) ? value : DEFAULT_PAGE_SIZE
}

// The API answers a page past the last one with the last page, and an empty list with page 1.
// When that is not the page in the address, fix the address so it says the page it shows,
// keeping the other filters
export function redirectPastLastPage(url: URL, meta: { page: number }) {
    if (meta.page !== pageFrom(url)) {
        if (meta.page === 1) url.searchParams.delete("pagina")
        else url.searchParams.set("pagina", String(meta.page))
        throw redirect(`${url.pathname}?${url.searchParams}`)
    }
}

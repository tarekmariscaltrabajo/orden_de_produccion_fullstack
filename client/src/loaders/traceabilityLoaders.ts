import { redirect, type LoaderFunctionArgs } from "react-router"
import {
    getCoilTrace,
    getInvoiceTrace,
    getOrderTrace,
    getPartNumberTrace,
    searchTrace,
    suggestTrace
} from "../services/TraceabilityService"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { traceAddress } from "../utils/trace"

// What was searched, as the API takes it: trimmed and up to 50 characters
export function searchFrom(url: URL) {
    return (url.searchParams.get("buscar") ?? "").trim().slice(0, 50)
}

// With one match the chain opens straight away; with several, the user picks. With none,
// what starts like it or contains it, as the field suggests
export async function traceSearchLoader({ request }: LoaderFunctionArgs) {
    const search = searchFrom(new URL(request.url))
    if (!search) return { search, matches: null, similar: [] }
    const matches = await searchTrace(search)
    if (matches.length === 1) throw redirect(traceAddress(matches[0], search))
    const similar = matches.length === 0 ? await suggestTrace(search) : []
    return { search, matches, similar }
}

// The suggestions of the search field while it is typed. Never throws: it answers a
// fetcher, and an error would replace the whole screen
export async function traceSuggestLoader({ request }: LoaderFunctionArgs) {
    const search = searchFrom(new URL(request.url))
    if (!search) return { search, suggestions: [] }
    try {
        return { search, suggestions: await suggestTrace(search) }
    } catch {
        return { search, suggestions: [] }
    }
}

export async function orderTraceLoader({ request, params }: LoaderFunctionArgs) {
    return {
        trace: await getOrderTrace(idFrom(params.id)),
        search: searchFrom(new URL(request.url))
    }
}

export async function coilTraceLoader({ params }: LoaderFunctionArgs) {
    return getCoilTrace(idFrom(params.id))
}

export async function partNumberTraceLoader({ request, params }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const trace = await getPartNumberTrace(idFrom(params.id), pageFrom(url), pageSizeFrom(url))
    redirectPastLastPage(url, trace.meta)
    return trace
}

// The invoice is what was searched
export async function invoiceTraceLoader({ request }: LoaderFunctionArgs) {
    const invoice = searchFrom(new URL(request.url))
    if (!invoice) throw redirect("/trazabilidad")
    return { invoice, coils: await getInvoiceTrace(invoice) }
}

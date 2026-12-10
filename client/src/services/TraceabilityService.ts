import { parse } from "valibot"
import {
    CoilTraceResponseSchema,
    InvoiceTraceResponseSchema,
    OrderTraceResponseSchema,
    PartNumberTraceResponseSchema,
    TraceSearchResponseSchema
} from "../types/traceability"
import { api } from "./api"

// Everything a text matches: a folio, subfolio, lot, order number, invoice or part number
export async function searchTrace(q: string) {
    const { data } = await api.get("/api/traceability/search", { params: { q } })
    return parse(TraceSearchResponseSchema, data).data
}

export async function getOrderTrace(id: number) {
    const { data } = await api.get(`/api/traceability/orders/${id}`)
    return parse(OrderTraceResponseSchema, data).data
}

export async function getCoilTrace(id: number) {
    const { data } = await api.get(`/api/traceability/coils/${id}`)
    return parse(CoilTraceResponseSchema, data).data
}

export async function getPartNumberTrace(id: number, page: number, limit: number) {
    const { data } = await api.get(`/api/traceability/part-numbers/${id}`, {
        params: { page, limit }
    })
    return parse(PartNumberTraceResponseSchema, data)
}

export async function getInvoiceTrace(invoice: string) {
    const { data } = await api.get("/api/traceability/invoices", { params: { invoice } })
    return parse(InvoiceTraceResponseSchema, data).data
}

// What starts like the text while it is typed, or contains it for an invoice or part number
export async function suggestTrace(q: string) {
    const { data } = await api.get("/api/traceability/suggest", { params: { q } })
    return parse(TraceSearchResponseSchema, data).data
}

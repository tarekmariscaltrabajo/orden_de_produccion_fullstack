import { parse } from "valibot"
import {
    CoilForOrderResponseSchema,
    CoilOptionsResponseSchema,
    OrderNumberCheckResponseSchema,
    OrderPlanResponseSchema,
    OrderResponseSchema,
    OrderDetailResponseSchema,
    OrdersResponseSchema,
    type OrderStatus,
    type NewOrderInput,
    type OrderHourInput,
    type CloseOrderInput,
    type OrderPlanInput
} from "../types/order"
import { sortQuery, type ListSort } from "../utils/sort"
import { api } from "./api"

export type OrderFilters = {
    page: number
    limit?: number
    status?: OrderStatus
    search?: string
    pressId?: number
    dateFrom?: string
    dateTo?: string
    sort?: ListSort
}

// A page of orders. Without a status, the inactive ones are left out
export async function getOrders(filters: OrderFilters) {
    const { data } = await api.get("/api/orders", {
        params: {
            page: filters.page,
            limit: filters.limit,
            status: filters.status,
            search: filters.search || undefined,
            pressId: filters.pressId,
            dateFrom: filters.dateFrom || undefined,
            dateTo: filters.dateTo || undefined,
            ...sortQuery(filters.sort)
        }
    })
    return parse(OrdersResponseSchema, data)
}

export async function getOrderById(id: number) {
    const { data } = await api.get(`/api/orders/${id}`)
    return parse(OrderDetailResponseSchema, data).data
}

// Only an open order can be taken out: its coil goes back to how it was
export async function deactivateOrder(id: number, reason: string) {
    await api.patch(`/api/orders/${id}/deactivate`, { reason })
}

// Closes an open order with at least one hour. It cannot be reopened
export async function closeOrder(id: number, closing: CloseOrderInput) {
    await api.patch(`/api/orders/${id}/close`, closing)
}

// The hours of an open order: captured, corrected or taken out
export async function createOrderHour(orderId: number, hour: OrderHourInput) {
    await api.post(`/api/orders/${orderId}/hours`, hour)
}

export async function updateOrderHour(orderId: number, hourId: number, hour: OrderHourInput) {
    await api.put(`/api/orders/${orderId}/hours/${hourId}`, hour)
}

export async function deleteOrderHour(orderId: number, hourId: number) {
    await api.delete(`/api/orders/${orderId}/hours/${hourId}`)
}

// The order that already has a number, or null when it is free. A deactivated one counts too
export async function getOrderByNumber(orderNumber: number) {
    const { data } = await api.get(`/api/orders/number/${orderNumber}`)
    return parse(OrderNumberCheckResponseSchema, data).data.order
}

// Whether the coil with that folio can go in a new order, with the picked die if there is one
export async function getCoilForOrder(folio: number, dieId?: number) {
    const { data } = await api.get(`/api/orders/coil/${folio}`, { params: { dieId } })
    return parse(CoilForOrderResponseSchema, data).data
}

// Up to 10 coils a new order can take, for the folio field while it is typed: by the start of
// the folio or part of the material's code. With a die, none that ran on another die
export async function getCoilOptions(search: string, dieId?: number) {
    const { data } = await api.get("/api/orders/coils", {
        params: { search: search || undefined, dieId }
    })
    return parse(CoilOptionsResponseSchema, data).data
}

// The order as the server would save it: lot, strokes and goals. Nothing is saved
export async function previewOrder(plan: OrderPlanInput) {
    const { data } = await api.post("/api/orders/preview", plan)
    return parse(OrderPlanResponseSchema, data).data
}

// Who authorized a coil of another material and why go only when the coil needs them
export async function createOrder(
    order: Omit<NewOrderInput, "otherMaterialAuthorizedBy" | "otherMaterialReason"> &
        Partial<Pick<NewOrderInput, "otherMaterialAuthorizedBy" | "otherMaterialReason">>
) {
    const { data } = await api.post("/api/orders", order)
    return parse(OrderResponseSchema, data).data
}

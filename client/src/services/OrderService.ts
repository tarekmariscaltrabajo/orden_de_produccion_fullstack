import { parse } from "valibot"
import {
    CoilForOrderResponseSchema,
    CoilOptionsResponseSchema,
    OrderPlanResponseSchema,
    OrderResponseSchema,
    type NewOrderInput,
    type OrderPlanInput
} from "../types/order"
import { api } from "./api"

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

export async function createOrder(order: NewOrderInput) {
    const { data } = await api.post("/api/orders", order)
    return parse(OrderResponseSchema, data).data
}

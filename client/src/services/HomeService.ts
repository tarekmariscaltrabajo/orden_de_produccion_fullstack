import { parse } from "valibot"
import { HomeResponseSchema } from "../types/home"
import { api } from "./api"

// What the home page shows, in one call
export async function getHome() {
    const { data } = await api.get("/api/home")
    return parse(HomeResponseSchema, data).data
}

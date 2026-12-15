import axios from "axios"
import { parse } from "valibot"
import { PressDisplayResponseSchema } from "../types/display"
import { apiConfig } from "./api"

// Apart from the app's own client: a screen has no session, and a refusal must stay on the screen
// instead of sending it to sign in
const screens = axios.create({ ...apiConfig, withCredentials: false })

// What the screen of a press shows, with the screens' key
export async function getPressDisplay(pressNumber: string, key: string) {
    const { data } = await screens.get(`/api/display/presses/${pressNumber}`, { params: { key } })
    return parse(PressDisplayResponseSchema, data).data
}

// Where the live changes of a press come from, as Server-Sent Events
export function pressEventsUrl(pressNumber: string, key: string) {
    const base = import.meta.env.VITE_API_URL ?? ""
    return `${base}/api/display/presses/${pressNumber}/events?key=${encodeURIComponent(key)}`
}

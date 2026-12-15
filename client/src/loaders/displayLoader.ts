import { isAxiosError } from "axios"
import type { LoaderFunctionArgs } from "react-router"
import { getPressDisplay } from "../services/DisplayService"
import type { PressDisplay } from "../types/display"

// What a press screen can end up showing. It never throws: a screen hangs on the floor with
// nobody to press a button, so it says what is wrong and keeps trying
export type PressScreen =
    | { kind: "ok"; display: PressDisplay }
    // Without ?clave= in the address
    | { kind: "no_key" }
    | { kind: "wrong_key" }
    // The server has no DISPLAY_KEY
    | { kind: "off" }
    | { kind: "not_found" }
    // The server did not answer, or answered with a failure: the screen keeps what it had
    | { kind: "offline" }

export type PressScreenData = { pressNumber: string; key: string; screen: PressScreen }

export async function pressDisplayLoader({
    params,
    request
}: LoaderFunctionArgs): Promise<PressScreenData> {
    const pressNumber = params.number ?? ""
    const key = new URL(request.url).searchParams.get("clave") ?? ""
    const answer = (screen: PressScreen) => ({ pressNumber, key, screen })
    if (!key) return answer({ kind: "no_key" })
    try {
        return answer({ kind: "ok", display: await getPressDisplay(pressNumber, key) })
    } catch (error) {
        const status = isAxiosError(error) ? error.response?.status : undefined
        if (status === 403) return answer({ kind: "wrong_key" })
        if (status === 503) return answer({ kind: "off" })
        if (status === 404 || status === 400) return answer({ kind: "not_found" })
        return answer({ kind: "offline" })
    }
}

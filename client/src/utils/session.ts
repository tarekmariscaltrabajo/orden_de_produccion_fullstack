import { nextShiftChange } from "./shift"

type Address = { pathname: string; search: string }

// The sign-in screen, with where to come back to. The home screen is left out of the address
export function signInPath({ pathname, search }: Address) {
    const from = pathname + search
    return from === "/" ? "/entrar" : `/entrar?volver=${encodeURIComponent(from)}`
}

// Where to go after signing in. Only a screen of the app: an address to another site, or to
// the sign-in screens themselves, goes to the home screen
export function returnPath(url: URL) {
    const from = url.searchParams.get("volver") ?? ""
    return /^\/(?![/\\])/.test(from) && !/^\/entrar(?![\w-])/.test(from) ? from : "/"
}

// When the app asks whether the same person is still there. Shared by the tabs: they are all
// the same person
const ASK_AT = "askWhoAt"
// Whoever signs in this close to the shift change is already the next shift's
const EARLY_MS = 30 * 60 * 1000

// Somebody just signed in, or said they are still there: ask again at the next shift change
export function startShift(moment = new Date()) {
    const from = new Date(moment.getTime() + EARLY_MS)
    localStorage.setItem(ASK_AT, String(nextShiftChange(from).getTime()))
}

// Whether the shift changed since then
export function isShiftOver(moment = new Date()) {
    const askAt = Number(localStorage.getItem(ASK_AT))
    if (!askAt) {
        // Nothing kept, like after clearing the browser's data: start counting now
        startShift(moment)
        return false
    }
    return moment.getTime() >= askAt
}

// Signing in or out in a tab changes who is in on every tab: the others hear it and ask again
const channel = new BroadcastChannel("session")
export const tellOtherTabs = () => channel.postMessage("changed")
export function onOtherTab(listener: () => void) {
    channel.addEventListener("message", listener)
    return () => channel.removeEventListener("message", listener)
}

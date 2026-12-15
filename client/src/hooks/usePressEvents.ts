import { useEffect, useRef, useState } from "react"
import { pressEventsUrl } from "../services/DisplayService"

// When the browser gave up on the stream (the server refused it, instead of not answering), the
// screen tries again after this long
const REOPEN_AFTER_MS = 30_000

// Calls onChange each time something happens on the press, and once more each time the stream
// comes back after dropping, since what happened meanwhile was missed. Says whether the stream
// is open right now: while it is not, the screen may be behind
export function usePressEvents(pressNumber: string, key: string, onChange: () => void) {
    const latest = useRef(onChange)
    useEffect(() => {
        latest.current = onChange
    })
    const [live, setLive] = useState(false)

    useEffect(() => {
        if (!key) return
        let source: EventSource | null = null
        let reopen: ReturnType<typeof setTimeout> | undefined
        let dropped = false

        const open = () => {
            source = new EventSource(pressEventsUrl(pressNumber, key))
            source.addEventListener("change", () => latest.current())
            source.onopen = () => {
                setLive(true)
                if (dropped) latest.current()
                dropped = false
            }
            source.onerror = () => {
                setLive(false)
                dropped = true
                // The browser tries again by itself unless the server answered with an error
                if (source?.readyState === EventSource.CLOSED) {
                    reopen = setTimeout(open, REOPEN_AFTER_MS)
                }
            }
        }
        open()
        return () => {
            clearTimeout(reopen)
            source?.close()
            setLive(false)
        }
    }, [pressNumber, key])

    return live
}

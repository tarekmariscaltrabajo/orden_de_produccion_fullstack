import { useEffect, useState } from "react"

export type Wait = { seconds: number; until: number }

// The seconds left of a wait, one by one until 0. Each new wait starts it over
export function useCountdown(wait: Wait | undefined) {
    const [left, setLeft] = useState(wait?.seconds ?? 0)
    const [lastWait, setLastWait] = useState(wait)
    if (wait !== lastWait) {
        setLastWait(wait)
        setLeft(wait?.seconds ?? 0)
    }

    // From the clock, not by subtracting: a tablet that sleeps comes back to the right time
    useEffect(() => {
        if (!wait) return
        const timer = setInterval(() => {
            const seconds = Math.max(0, Math.ceil((wait.until - Date.now()) / 1000))
            setLeft(Math.min(seconds, wait.seconds))
            if (seconds === 0) clearInterval(timer)
        }, 250)
        return () => clearInterval(timer)
    }, [wait])

    return left
}

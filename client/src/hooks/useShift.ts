import { useEffect, useState } from "react"
import type { Shift } from "../types/order"
import { suggestedShift } from "../utils/shift"

// The shift the plant is in, which changes while the screen stays open
export function useShift() {
    const [shift, setShift] = useState<Shift>(() => suggestedShift())
    useEffect(() => {
        const timer = setInterval(() => setShift(suggestedShift()), 15_000)
        return () => clearInterval(timer)
    }, [])
    return shift
}

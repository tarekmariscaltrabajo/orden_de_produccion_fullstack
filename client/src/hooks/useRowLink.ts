import type { MouseEvent } from "react"
import { useNavigate } from "react-router"

// The look of a row that opens with a click
export const rowLinkClass = "cursor-pointer hover:bg-page"

// A list row that opens its record with a click anywhere on it. A link or button in the row
// does its own thing, and selecting text is not a click. Ctrl, Cmd or the wheel open it in
// another tab, as a link would. The row keeps a real link (its number or code) for the keyboard
export function useRowLink() {
    const navigate = useNavigate()

    function openRow(event: MouseEvent, to: string) {
        if (event.button !== 0 && event.button !== 1) return
        if ((event.target as HTMLElement).closest("a, button")) return
        if (window.getSelection()?.toString()) return
        if (event.button === 1 || event.ctrlKey || event.metaKey) {
            window.open(to, "_blank", "noopener")
        } else {
            navigate(to)
        }
    }

    // What a row spreads to take the click
    return (to: string) => ({
        onClick: (event: MouseEvent) => openRow(event, to),
        onAuxClick: (event: MouseEvent) => openRow(event, to)
    })
}

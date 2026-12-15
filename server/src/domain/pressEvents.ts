// What happened on a press, for the screens that show it: an order opened, closed or taken
// out, or an hour captured, corrected or taken out. Only that something changed: each screen
// asks the API again for what it shows
export type PressEvent = {
    pressId: number
    action:
        | "order_opened"
        | "order_closed"
        | "order_deactivated"
        | "hour_captured"
        | "hour_corrected"
        | "hour_deleted"
}

type Listener = (event: PressEvent) => void

// The server runs as one process, so who listens is kept here. With more than one, the events
// would have to go through the database (LISTEN/NOTIFY)
const listeners = new Set<Listener>()

// Hears every event from now on, until the function it gives back is called
export function onPressEvent(listener: Listener) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

// Tells every listener. Called once the change is saved, never inside its transaction: a screen
// that asks right away must find it. A listener that fails does not stop the others, nor the
// request that made the change
export function pressChanged(event: PressEvent) {
    for (const listener of listeners) {
        try {
            listener(event)
        } catch (error) {
            console.error(error)
        }
    }
}

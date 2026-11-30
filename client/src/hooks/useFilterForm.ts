import { useEffect, useRef } from "react"
import { useLocation, useNavigation, useSubmit } from "react-router"

// A GET form of filters whose values live in the address, like ?buscar=cmal&estado=partial
export function useFilterForm(search: string) {
    const submit = useSubmit()
    const navigation = useNavigation()
    const location = useLocation()
    const searchRef = useRef<HTMLInputElement>(null)
    const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

    // Back and forward change the search in the address: show it, unless the user is typing
    useEffect(() => {
        const input = searchRef.current
        if (input && document.activeElement !== input) {
            input.value = search
        }
    }, [search])

    useEffect(() => () => clearTimeout(searchTimer.current), [])

    // Sends the filters without the empty ones. It leaves out pagina, so a new filter starts on page 1
    function submitFilters(form: HTMLFormElement, replace = false) {
        clearTimeout(searchTimer.current)
        const data = new FormData(form)
        for (const [name, value] of [...data.entries()]) {
            if (!String(value).trim()) data.delete(name)
        }
        submit(data, { method: "get", replace })
    }

    // Waits for a pause in the typing; it replaces the history entry so Back skips each letter
    function submitWhileTyping(form: HTMLFormElement) {
        clearTimeout(searchTimer.current)
        searchTimer.current = setTimeout(() => submitFilters(form, true), 300)
    }

    // A search, a filter or a page reloads only the list: dim just that while it loads
    const isReloadingList =
        navigation.state === "loading" && navigation.location.pathname === location.pathname

    return { searchRef, submitFilters, submitWhileTyping, isReloadingList }
}

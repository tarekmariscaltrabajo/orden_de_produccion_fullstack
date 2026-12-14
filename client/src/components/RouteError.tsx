import { useEffect, useRef, useState, type ComponentType, type SVGProps } from "react"
import { isAxiosError } from "axios"
import { useMatches, useRevalidator, useRouteError } from "react-router"
import {
    ExclamationTriangleIcon,
    LockClosedIcon,
    MagnifyingGlassIcon,
    SignalSlashIcon
} from "@heroicons/react/24/outline"
import type { Permission } from "../types/user"
import { problemsOf } from "../utils/apiError"
import MessageCard, { MessageCardLink } from "./MessageCard"

// While the server is unreachable, the screen tries again on its own this often
const RETRY_EVERY_MS = 15_000

// A route's `handle` names its screen, so an error can say which one failed to open. A screen
// of one record also names its list, where to go back when the record does not exist
export type ScreenHandle = {
    screen: string
    list?: { to: string; label: string }
    // What the role needs to use the screen: without it, the layout does not open it
    needs?: Permission
}

function hasScreen(handle: unknown): handle is ScreenHandle {
    return typeof (handle as ScreenHandle | undefined)?.screen === "string"
}

type ErrorView = {
    Icon: ComponentType<SVGProps<SVGSVGElement>>
    title: string
    message: string
    canRetry: boolean
    retriesAlone: boolean
    isNotFound: boolean
}

function describeError(error: unknown, screen: string, problem?: string): ErrorView {
    if (isAxiosError(error) && !error.response) {
        return {
            Icon: SignalSlashIcon,
            title: "Sin conexión con el servidor",
            message: `${problem ?? `No se pudo abrir ${screen}.`} Revisa que la computadora esté conectada a la red de la planta. Si sigue igual, avisa a sistemas.`,
            canRetry: true,
            retriesAlone: true,
            isNotFound: false
        }
    }
    const status = isAxiosError(error) ? error.response?.status : undefined
    // The address names a record that does not exist, or an id that is not a number
    if (status === 404 || status === 400) {
        return {
            Icon: MagnifyingGlassIcon,
            title: "Ups, no encontramos lo que buscas",
            message: "Este registro no existe.",
            canRetry: false,
            retriesAlone: false,
            isNotFound: true
        }
    }
    if (status === 403 && isAxiosError(error)) {
        // The permission was taken away while the screen was open
        if (problemsOf(error)[0]?.code === "permission_denied") {
            return {
                Icon: LockClosedIcon,
                title: "Tu rol no puede hacer esto",
                message:
                    "Un administrador cambió lo que puede hacer tu rol, y esto ya no. No se guardó nada.",
                canRetry: false,
                retriesAlone: false,
                isNotFound: false
            }
        }
        return {
            Icon: LockClosedIcon,
            title: "Esta pantalla es del administrador",
            message: "Si necesitas algo de aquí, pídeselo a un administrador.",
            canRetry: false,
            retriesAlone: false,
            isNotFound: false
        }
    }
    const cause = status
        ? `El servidor respondió con un error ${status}.`
        : "Ocurrió un error inesperado."
    return {
        Icon: ExclamationTriangleIcon,
        title: "Algo salió mal",
        message: `${problem ? `${problem} ` : ""}${cause} Intenta de nuevo; si sigue igual, avisa a sistemas.`,
        canRetry: true,
        retriesAlone: false,
        isNotFound: false
    }
}

// Bare, for a screen that opens in a modal: the modal frames the card. Trying again loads the
// screen again; what failed doing something else says what went wrong, and how to do it again
export default function RouteError({
    bare = false,
    problem,
    retryWith
}: {
    bare?: boolean
    problem?: string
    retryWith?: { run: () => void; isRunning: boolean }
}) {
    const error = useRouteError()
    const revalidator = useRevalidator()
    const again = retryWith ?? {
        run: revalidator.revalidate,
        isRunning: revalidator.state === "loading"
    }
    // The deepest route that names its screen; the root layout names none
    const screen = useMatches().findLast((match) => hasScreen(match.handle))?.handle as
        ScreenHandle | undefined
    const { Icon, title, message, canRetry, retriesAlone, isNotFound } = describeError(
        error,
        screen?.screen ?? "esta pantalla",
        problem
    )
    // A record that does not exist leads back to its list, the one way out
    const list = isNotFound ? screen?.list : undefined
    const isRetrying = again.isRunning

    // Only a retry the user asked for dims the button: the automatic one changes nothing on screen
    const [isRetryPressed, setIsRetryPressed] = useState(false)
    const wasRetrying = useRef(false)
    useEffect(() => {
        if (wasRetrying.current && !isRetrying) {
            setIsRetryPressed(false)
        }
        wasRetrying.current = isRetrying
    }, [isRetrying])

    function retry() {
        setIsRetryPressed(true)
        again.run()
    }

    useEffect(() => {
        console.error(error)
    }, [error])

    // The timer reads the latest way to try again, so it is not restarted on every render
    const againRef = useRef(again)
    useEffect(() => {
        againRef.current = again
    })

    // Trying again clears this error as soon as the server answers again
    useEffect(() => {
        if (!retriesAlone) {
            return
        }
        const timer = setInterval(() => {
            if (!againRef.current.isRunning) againRef.current.run()
        }, RETRY_EVERY_MS)
        return () => clearInterval(timer)
    }, [retriesAlone])

    return (
        <MessageCard
            Icon={Icon}
            title={title}
            message={message}
            isAlert
            bare={bare}
            actions={
                <>
                    {canRetry && (
                        <button
                            type="button"
                            onClick={retry}
                            disabled={isRetryPressed}
                            aria-busy={isRetryPressed}
                            className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Reintentar
                        </button>
                    )}
                    {list ? (
                        <MessageCardLink to={list.to}>Ir a {list.label}</MessageCardLink>
                    ) : (
                        <MessageCardLink to="/">Ir al inicio</MessageCardLink>
                    )}
                </>
            }
            footer={
                retriesAlone && (
                    <p className="text-xs text-ink-soft">
                        Se vuelve a intentar sola cada 15 segundos.
                    </p>
                )
            }
        />
    )
}

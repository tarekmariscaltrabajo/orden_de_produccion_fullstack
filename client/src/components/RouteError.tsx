import { useEffect, useRef, useState, type ComponentType, type SVGProps } from "react"
import { isAxiosError } from "axios"
import { Link, useMatches, useRevalidator, useRouteError } from "react-router"
import {
    ExclamationTriangleIcon,
    MagnifyingGlassIcon,
    SignalSlashIcon
} from "@heroicons/react/24/outline"

// While the server is unreachable, the screen tries again on its own this often
const RETRY_EVERY_MS = 15_000

// A route's `handle` names its screen, so an error can say which one failed to open
export type ScreenHandle = { screen: string }

function hasScreen(handle: unknown): handle is ScreenHandle {
    return typeof (handle as ScreenHandle | undefined)?.screen === "string"
}

type ErrorView = {
    Icon: ComponentType<SVGProps<SVGSVGElement>>
    title: string
    message: string
    canRetry: boolean
    retriesAlone: boolean
}

function describeError(error: unknown, screen: string): ErrorView {
    if (isAxiosError(error) && !error.response) {
        return {
            Icon: SignalSlashIcon,
            title: "Sin conexión con el servidor",
            message: `No se pudo abrir ${screen}. Revisa que la computadora esté conectada a la red de la planta. Si sigue igual, avisa a sistemas.`,
            canRetry: true,
            retriesAlone: true
        }
    }
    const status = isAxiosError(error) ? error.response?.status : undefined
    if (status === 404 || status === 400) {
        return {
            Icon: MagnifyingGlassIcon,
            title: "No se encontró lo que buscabas",
            message: "Revisa la dirección o vuelve al inicio.",
            canRetry: false,
            retriesAlone: false
        }
    }
    return {
        Icon: ExclamationTriangleIcon,
        title: "Algo salió mal",
        message: status
            ? `El servidor respondió con un error ${status}. Intenta de nuevo; si sigue igual, avisa a sistemas.`
            : "Ocurrió un error inesperado. Intenta de nuevo; si sigue igual, avisa a sistemas.",
        canRetry: true,
        retriesAlone: false
    }
}

export default function RouteError() {
    const error = useRouteError()
    const revalidator = useRevalidator()
    // The deepest route that names its screen; the root layout names none
    const screen = useMatches().findLast((match) => hasScreen(match.handle))?.handle as
        ScreenHandle | undefined
    const { Icon, title, message, canRetry, retriesAlone } = describeError(
        error,
        screen?.screen ?? "esta pantalla"
    )
    const isRetrying = revalidator.state === "loading"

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
        revalidator.revalidate()
    }

    useEffect(() => {
        console.error(error)
    }, [error])

    // The timer reads the latest revalidator, so it is not restarted on every render
    const revalidatorRef = useRef(revalidator)
    useEffect(() => {
        revalidatorRef.current = revalidator
    })

    // Reloading the screen's data clears this error as soon as the server answers again
    useEffect(() => {
        if (!retriesAlone) {
            return
        }
        const timer = setInterval(() => {
            if (revalidatorRef.current.state === "idle") {
                revalidatorRef.current.revalidate()
            }
        }, RETRY_EVERY_MS)
        return () => clearInterval(timer)
    }, [retriesAlone])

    return (
        <div className="flex min-h-[60vh] items-center justify-center p-4">
            <div
                role="alert"
                className="flex max-w-lg flex-col items-center gap-3.5 rounded-2xl border border-line bg-white px-8 py-9 text-center"
            >
                <div className="flex size-16 items-center justify-center rounded-full bg-page">
                    <Icon className="size-8 text-ink-soft" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <h1 className="text-[22px] font-bold">{title}</h1>
                <p className="text-sm leading-relaxed text-ink-soft">{message}</p>
                <div className="mt-1 flex flex-wrap justify-center gap-2.5">
                    {canRetry && (
                        <button
                            type="button"
                            onClick={retry}
                            disabled={isRetryPressed}
                            aria-busy={isRetryPressed}
                            className="h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Reintentar
                        </button>
                    )}
                    <Link
                        to="/"
                        className="flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        Ir al inicio
                    </Link>
                </div>
                {retriesAlone && (
                    <p className="text-xs text-ink-soft">
                        Se vuelve a intentar sola cada 15 segundos.
                    </p>
                )}
            </div>
        </div>
    )
}

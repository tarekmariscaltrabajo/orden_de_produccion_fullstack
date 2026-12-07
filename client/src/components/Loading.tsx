import { useEffect, useState } from "react"
import { ClockIcon } from "@heroicons/react/24/outline"
import Sidebar from "./Sidebar"

// After this long the screen says it is taking longer than it should
const SLOW_AFTER_MS = 8_000

// A gray block in place of text that is on its way. It pulses, unless the computer has
// animations turned off
function Bar({ className }: { className: string }) {
    return <span className={`block rounded-md motion-safe:animate-pulse ${className}`} />
}

function SkeletonRow({ first, second }: { first: string; second: string }) {
    return (
        <div className="flex h-11 items-center gap-6 border-b border-line px-3 last:border-b-0">
            <Bar className={`h-3 bg-skeleton ${first}`} />
            <Bar className={`h-3 bg-skeleton-soft ${second}`} />
            <Bar className="ml-auto h-4.5 w-13 rounded-full bg-skeleton-soft" />
        </div>
    )
}

// The first screen while its data arrives, the only time the app shows it. The real menu is
// there from the start, so nothing jumps when the screen comes in; the right side is a
// skeleton shaped like any screen, since the one coming is not known yet. startSlow shows the
// slow notice from the start, for the preview page only
export default function Loading({ startSlow = false }: { startSlow?: boolean }) {
    const [isSlow, setIsSlow] = useState(startSlow)

    useEffect(() => {
        if (isSlow) return
        const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS)
        return () => clearTimeout(timer)
    }, [isSlow])

    return (
        <div className="flex min-h-screen flex-col lg:flex-row">
            <Sidebar />
            <main aria-busy="true" className="flex min-w-0 flex-1 flex-col gap-5 px-10 py-8">
                <p role="status" className="sr-only">
                    Cargando…
                </p>
                <div aria-hidden="true" className="flex flex-col gap-5">
                    <Bar className="h-7.5 w-55 bg-skeleton" />
                    <div className="flex gap-4 border-b border-line pb-3.5">
                        <Bar className="h-3.5 w-22 bg-skeleton" />
                        <Bar className="h-3.5 w-30 bg-skeleton-soft" />
                        <Bar className="h-3.5 w-20 bg-skeleton-soft" />
                        <Bar className="h-3.5 w-18 bg-skeleton-soft" />
                    </div>
                    <section className="flex flex-col gap-3.5 rounded-xl border border-line bg-white p-5">
                        <Bar className="h-4 w-40 bg-skeleton" />
                        <Bar className="h-3 w-65 max-w-full bg-skeleton-soft" />
                        <Bar className="h-11 rounded-lg bg-skeleton-soft" />
                        <div className="overflow-hidden rounded-lg border border-line">
                            <div className="h-9 border-b border-line bg-page" />
                            <SkeletonRow first="w-35" second="w-22" />
                            <SkeletonRow first="w-30" second="w-37" />
                            <SkeletonRow first="w-37" second="w-18" />
                            <SkeletonRow first="w-28" second="w-30" />
                        </div>
                    </section>
                </div>

                {isSlow && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-start gap-3 rounded-xl border border-line bg-white px-4 py-3.5"
                    >
                        <ClockIcon
                            className="mt-px size-5 shrink-0 text-ink-soft"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                        <div className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1 text-sm">
                            <p className="font-semibold">Está tardando más de lo normal.</p>
                            <p className="text-ink-soft">
                                Revisa que la computadora esté conectada a la red de la planta. Si
                                no carga, avisa a sistemas.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="btn-secondary ml-auto h-10 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-white px-3.5 text-[13px] font-semibold"
                        >
                            Recargar la página
                        </button>
                    </div>
                )}
            </main>
        </div>
    )
}

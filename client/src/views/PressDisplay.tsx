import { useEffect, useState, type ReactNode } from "react"
import { PauseIcon, StopIcon } from "@heroicons/react/24/outline"
import { useLoaderData, useRevalidator } from "react-router"
import type { pressDisplayLoader, PressScreen } from "../loaders/displayLoader"
import { usePressEvents } from "../hooks/usePressEvents"
import type { PressDisplay as Display, PressStatus, ScreenPart } from "../types/display"
import type { PartPosition } from "../types/partNumber"
import { PLANT_TIME_ZONE } from "../config"
import { hourLabel, plantDay, plantTime, suggestedShift } from "../utils/shift"

// The screen is drawn for a 1920 × 1080 television and scaled to whatever it hangs on
const STAGE_WIDTH = 1920
const STAGE_HEIGHT = 1080
// Asks again now and then even without changes: a press becomes paused just by time passing
const REFRESH_MS = 60_000
const CLOCK_MS = 15_000

const positionNames: Record<PartPosition, string> = {
    left: "Izquierda",
    right: "Derecha",
    center: "Centro"
}

// The whole screen takes the color of the status, so it reads from across the floor before a
// word does. Dark text on amber: white on it reads poorly
const looks: Record<
    PressStatus,
    {
        title: string
        screen: string
        soft: string
        line: string
        tag: string
        disc: string
        icon: string
    }
> = {
    producing: {
        title: "En producción",
        screen: "bg-[#15803d] text-white",
        soft: "text-[#dcfce7]",
        line: "border-white/30",
        tag: "text-[#bbf7d0]",
        disc: "bg-white",
        icon: "text-[#15803d]"
    },
    paused: {
        title: "En pausa",
        screen: "bg-[#f59e0b] text-[#1c1305]",
        soft: "text-[#3d2a06]",
        line: "border-[#1c1305]/30",
        tag: "text-[#3d2a06]",
        disc: "bg-[#1c1305]",
        icon: "text-[#f59e0b]"
    },
    idle: {
        title: "Sin producción",
        screen: "bg-[#374151] text-white",
        soft: "text-[#d1d5db]",
        line: "border-white/25",
        tag: "text-[#d1d5db]",
        disc: "bg-[#1f2937]",
        icon: "text-[#d1d5db]"
    }
}

// The plant's date, as Jueves 17/12/2026
function plantDate(moment: Date) {
    const text = new Intl.DateTimeFormat("es-MX", {
        timeZone: PLANT_TIME_ZONE,
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(moment)
    const [weekday, date] = text.split(", ")
    return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date}`
}

// Since when, in words: the time alone if it was today, with the day if not
function sinceWhen(iso: string, now: Date) {
    const moment = new Date(iso)
    const day = plantDay(moment)
    if (day === plantDay(now)) return `las ${plantTime(moment)}`
    const [, month, date] = day.split("-")
    return `el ${date}/${month} a las ${plantTime(moment)}`
}

// How long ago, as 6 h 23 min, 12 min under an hour, or 6 d 22 h past a day
function elapsed(iso: string, now: Date) {
    const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000))
    const hours = Math.floor(minutes / 60)
    // Past a day the minutes no longer matter: 6 d 22 h
    if (hours >= 24) return `${Math.floor(hours / 24)} d ${hours % 24} h`
    const rest = String(minutes % 60).padStart(hours > 0 ? 2 : 1, "0")
    return hours > 0 ? `${hours} h ${rest} min` : `${rest} min`
}

// What goes under the status
function statusLine(display: Display, now: Date) {
    const { order, lastOrder } = display
    if (display.status === "producing" && order) {
        return `Desde ${sinceWhen(order.openedAt, now)} · ${elapsed(order.openedAt, now)}`
    }
    if (display.status === "paused" && order) {
        const since = order.lastCaptureAt ?? order.openedAt
        const what = order.lastCaptureAt ? "Sin captura" : "Sin horas capturadas"
        return `${what} desde ${sinceWhen(since, now)} · hace ${elapsed(since, now)}`
    }
    if (lastOrder) return `Sin orden abierta desde ${sinceWhen(lastOrder.closedAt, now)}`
    return "Todavía no ha tenido órdenes"
}

// Scales the 1920 × 1080 stage to the window, keeping its shape
function useStageScale() {
    const measure = () =>
        Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT)
    const [scale, setScale] = useState(measure)
    useEffect(() => {
        const update = () => setScale(measure())
        window.addEventListener("resize", update)
        return () => window.removeEventListener("resize", update)
    }, [])
    return scale
}

// The stage, and around it the same color, so a television of another shape shows no bars
function Stage({ colors, children }: { colors: string; children: ReactNode }) {
    const scale = useStageScale()
    return (
        <div
            className={`fixed inset-0 flex items-center justify-center overflow-hidden font-sans ${colors}`}
        >
            <div
                className="shrink-0"
                style={{ width: STAGE_WIDTH * scale, height: STAGE_HEIGHT * scale }}
            >
                <div
                    className="flex origin-top-left flex-col justify-between px-16 pt-11 pb-10"
                    style={{
                        width: STAGE_WIDTH,
                        height: STAGE_HEIGHT,
                        transform: `scale(${scale})`
                    }}
                >
                    {children}
                </div>
            </div>
        </div>
    )
}

function Clock({ now, soft }: { now: Date; soft: string }) {
    return (
        <div className="flex flex-col items-end gap-1.5">
            <span className="text-[64px] leading-none font-bold tabular-nums">
                {plantTime(now)}
            </span>
            <span className={`text-[26px] ${soft}`}>
                {plantDate(now)} · Turno {suggestedShift(now)}
            </span>
        </div>
    )
}

// While the press produces, a white dot that beats with a ring spreading out of it: something
// moving on the screen means the press is producing and the screen is up to date. Without the
// stream the dot stands still, so whoever walks by knows it may be behind
function LiveDot({ live }: { live: boolean }) {
    return (
        <div
            aria-hidden="true"
            className="relative flex size-22 shrink-0 items-center justify-center"
        >
            {live && (
                <span className="absolute inset-0 animate-ripple rounded-full border-4 border-white motion-reduce:animate-none" />
            )}
            <span
                className={`size-10 rounded-full bg-white ${live ? "animate-beat motion-reduce:animate-none" : ""}`}
            />
        </div>
    )
}

function StatusIcon({ status, live }: { status: PressStatus; live: boolean }) {
    if (status === "producing") return <LiveDot live={live} />
    const look = looks[status]
    const Icon = status === "paused" ? PauseIcon : StopIcon
    return (
        <div
            className={`flex size-22 shrink-0 items-center justify-center rounded-full ${look.disc}`}
        >
            <Icon aria-hidden="true" className={`size-11 stroke-[2.5] ${look.icon}`} />
        </div>
    )
}

function Part({ part, tag, big }: { part: ScreenPart; tag: string; big: boolean }) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <span className={`text-[24px] font-semibold ${tag}`}>
                {positionNames[part.position]}
            </span>
            <span
                className={`line-clamp-2 leading-[1.1] font-bold ${big ? "text-[64px]" : "text-[56px]"}`}
            >
                {part.partNumber.name}
            </span>
            <span className="font-mono text-[28px] opacity-85">{part.partNumber.code}</span>
        </div>
    )
}

function Fact({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
    return (
        <span className="min-w-0 truncate">
            {label} <strong className={`font-bold ${mono ? "font-mono" : ""}`}>{children}</strong>
        </span>
    )
}

function Board({
    display,
    now,
    live,
    offline
}: {
    display: Display
    now: Date
    live: boolean
    offline: boolean
}) {
    const look = looks[display.status]
    const { order, lastOrder } = display
    return (
        <Stage colors={look.screen}>
            <header className="flex items-center justify-between gap-10">
                <div className="flex min-w-0 items-center gap-6">
                    <StatusIcon status={display.status} live={live && !offline} />
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-[64px] leading-none font-extrabold">
                            {look.title}
                        </span>
                        <span className={`truncate text-[28px] ${look.soft}`}>
                            {statusLine(display, now)}
                        </span>
                    </div>
                </div>
                <Clock now={now} soft={look.soft} />
            </header>

            <h1 className="m-0 text-[360px] leading-[0.9] font-black tracking-[-12px] whitespace-nowrap">
                Prensa {display.press.number}
            </h1>

            <div className={`border-t-2 pt-8 ${look.line}`}>
                {order ? (
                    <div
                        className={`grid gap-12 ${order.parts.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
                    >
                        {order.parts.map((part) => (
                            <Part
                                key={part.position}
                                part={part}
                                tag={look.tag}
                                big={order.parts.length === 1}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col gap-2">
                        <span className="text-[64px] leading-[1.1] font-bold">
                            Esperando orden de producción
                        </span>
                        <span className={`text-[28px] ${look.soft}`}>
                            La pantalla cambia sola en cuanto se abra una orden en esta prensa
                        </span>
                    </div>
                )}
            </div>

            <footer className={`flex items-center gap-16 text-[28px] ${look.soft}`}>
                {order && (
                    <>
                        <Fact label="Orden">{order.number}</Fact>
                        <Fact label="Troquel">{order.die.name}</Fact>
                        <Fact label="Lote" mono>
                            {order.lot}
                        </Fact>
                        <Fact label="Última hora">
                            {order.lastHour === null ? "sin horas" : hourLabel(order.lastHour)}
                        </Fact>
                    </>
                )}
                {!order && lastOrder && (
                    <>
                        <Fact label="Última orden">{lastOrder.number}</Fact>
                        <Fact label="Pieza">
                            {lastOrder.parts.map((part) => part.partNumber.name).join(" / ")}
                        </Fact>
                        <Fact label="Cerrada">{plantTime(new Date(lastOrder.closedAt))}</Fact>
                    </>
                )}
                {offline && (
                    <span className="ml-auto shrink-0 rounded-full bg-[#7f1d1d] px-5 py-2 text-[24px] font-semibold text-[#fecaca]">
                        Sin conexión con el servidor · reintentando
                    </span>
                )}
            </footer>
        </Stage>
    )
}

// What the screen says when it cannot show the press
const problems: Record<Exclude<PressScreen["kind"], "ok">, { title: string; detail: string }> = {
    no_key: {
        title: "Falta la clave de la pantalla",
        detail: "Abre esta dirección con ?clave= y la clave de las pantallas"
    },
    wrong_key: {
        title: "La clave de la pantalla no es correcta",
        detail: "Revisa la clave en la dirección de esta pantalla"
    },
    off: {
        title: "Las pantallas no están activadas",
        detail: "Falta poner DISPLAY_KEY en el servidor"
    },
    not_found: {
        title: "Esta prensa no existe",
        detail: "Revisa el número de prensa en la dirección"
    },
    offline: {
        title: "Sin conexión con el servidor",
        detail: "La pantalla vuelve a intentarlo sola"
    }
}

// Dark, apart from the three statuses, so nobody takes it for one of them
function Problem({
    pressNumber,
    kind,
    now
}: {
    pressNumber: string
    kind: keyof typeof problems
    now: Date
}) {
    const { title, detail } = problems[kind]
    return (
        <Stage colors="bg-[#0e1216] text-[#e8ecf0]">
            <header className="flex items-center justify-between">
                <span className="text-[96px] leading-none font-black">Prensa {pressNumber}</span>
                <Clock now={now} soft="text-[#8b96a3]" />
            </header>
            <div className="flex flex-col gap-6">
                <p className="m-0 text-[72px] font-bold text-[#fca5a5]">{title}</p>
                <p className="m-0 text-[34px] text-[#8b96a3]">{detail}</p>
            </div>
            <span />
        </Stage>
    )
}

export default function PressDisplay() {
    const { pressNumber, key, screen } = useLoaderData<typeof pressDisplayLoader>()
    const revalidator = useRevalidator()
    const [now, setNow] = useState(() => new Date())
    // What the screen last showed, kept while the server does not answer
    const [lastGood, setLastGood] = useState<Display | null>(null)
    if (screen.kind === "ok" && screen.display !== lastGood) setLastGood(screen.display)

    // Always, even halfway through a load: that one may have started before the change was saved
    const live = usePressEvents(pressNumber, key, () => void revalidator.revalidate())

    useEffect(() => {
        const clock = setInterval(() => setNow(new Date()), CLOCK_MS)
        return () => clearInterval(clock)
    }, [])
    useEffect(() => {
        const timer = setInterval(() => {
            if (revalidator.state === "idle") void revalidator.revalidate()
        }, REFRESH_MS)
        return () => clearInterval(timer)
    }, [revalidator])

    if (screen.kind === "ok") {
        return <Board display={screen.display} now={now} live={live} offline={false} />
    }
    if (screen.kind === "offline" && lastGood) {
        return <Board display={lastGood} now={now} live={false} offline />
    }
    return <Problem pressNumber={pressNumber} kind={screen.kind} now={now} />
}

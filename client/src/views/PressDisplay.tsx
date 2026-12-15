import { useEffect, useState, type ReactNode } from "react"
import { PauseIcon, PlayIcon, StopIcon } from "@heroicons/react/24/outline"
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

// How each status looks from across the floor
const looks: Record<
    PressStatus,
    {
        title: string
        band: string
        ink: string
        soft: string
        disc: string
        icon: string
        tag: string
    }
> = {
    producing: {
        title: "En producción",
        band: "bg-[#15803d]",
        ink: "text-white",
        soft: "text-[#dcfce7]",
        disc: "bg-white",
        icon: "text-[#15803d]",
        tag: "text-[#86efac]"
    },
    paused: {
        title: "En pausa",
        band: "bg-[#f59e0b]",
        ink: "text-[#1c1305]",
        soft: "text-[#3d2a06]",
        disc: "bg-[#1c1305]",
        icon: "text-[#f59e0b]",
        tag: "text-[#fcd34d]"
    },
    idle: {
        title: "Sin producción",
        band: "bg-[#2a323b]",
        ink: "text-white",
        soft: "text-[#c3ccd5]",
        disc: "bg-[#0e1216]",
        icon: "text-[#aab4bf]",
        tag: "text-[#aab4bf]"
    }
}

const icons: Record<PressStatus, typeof PlayIcon> = {
    producing: PlayIcon,
    paused: PauseIcon,
    idle: StopIcon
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

// What the band says under the status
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

function Stage({ children }: { children: ReactNode }) {
    const scale = useStageScale()
    return (
        <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-[#0e1216]">
            <div
                className="shrink-0"
                style={{ width: STAGE_WIDTH * scale, height: STAGE_HEIGHT * scale }}
            >
                <div
                    className="flex origin-top-left flex-col bg-[#0e1216] font-sans text-[#e8ecf0]"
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

function Header({ pressNumber, now }: { pressNumber: string | number; now: Date }) {
    return (
        <header className="flex items-center justify-between border-b border-[#232a32] px-16 py-10">
            <div className="flex items-baseline gap-5">
                <span className="text-[40px] font-medium text-[#8b96a3]">Prensa</span>
                <span className="text-[104px] leading-none font-extrabold">{pressNumber}</span>
            </div>
            <div className="flex flex-col items-end gap-1.5">
                <span className="text-[64px] leading-none font-semibold tabular-nums">
                    {plantTime(now)}
                </span>
                <span className="text-[26px] text-[#8b96a3]">
                    {plantDate(now)} · Turno {suggestedShift(now)}
                </span>
            </div>
        </header>
    )
}

function Fact({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[22px] text-[#8b96a3]">{label}</span>
            <span className={`truncate text-[36px] font-semibold ${mono ? "font-mono" : ""}`}>
                {children}
            </span>
        </div>
    )
}

function PartCard({ part, tag, big }: { part: ScreenPart; tag: string; big: boolean }) {
    return (
        <div className="flex min-w-0 flex-col gap-3.5 rounded-[20px] border border-[#262e37] bg-[#161c22] px-10 py-9">
            <span className={`text-[26px] font-semibold ${tag}`}>
                {positionNames[part.position]}
            </span>
            <span
                className={`line-clamp-2 leading-[1.1] font-bold ${big ? "text-[72px]" : "text-[60px]"}`}
            >
                {part.partNumber.name}
            </span>
            <span className="font-mono text-[32px] text-[#8b96a3]">{part.partNumber.code}</span>
        </div>
    )
}

function Board({ display, now, offline }: { display: Display; now: Date; offline: boolean }) {
    const look = looks[display.status]
    const Icon = icons[display.status]
    const { order, lastOrder } = display
    return (
        <Stage>
            <Header pressNumber={display.press.number} now={now} />

            <section className={`flex items-center gap-10 px-16 py-11 ${look.band}`}>
                <div
                    className={`flex size-32 shrink-0 items-center justify-center rounded-full ${look.disc}`}
                >
                    <Icon aria-hidden="true" className={`size-16 stroke-[2.5] ${look.icon}`} />
                </div>
                <div className="flex flex-col gap-2.5">
                    <h1
                        className={`m-0 text-[120px] leading-none font-extrabold tracking-[-2px] ${look.ink}`}
                    >
                        {look.title}
                    </h1>
                    <p className={`m-0 text-[36px] ${look.soft}`}>{statusLine(display, now)}</p>
                </div>
            </section>

            <main className="flex min-h-0 flex-1 flex-col gap-6 px-16 py-12">
                {order ? (
                    <>
                        <p className="m-0 text-[28px] font-semibold text-[#8b96a3]">
                            {display.status === "producing"
                                ? "Pieza en producción"
                                : "Pieza de la orden abierta"}
                        </p>
                        <div
                            className={`grid gap-8 ${order.parts.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
                        >
                            {order.parts.map((part) => (
                                <PartCard
                                    key={part.position}
                                    part={part}
                                    tag={look.tag}
                                    big={order.parts.length === 1}
                                />
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
                        <p className="m-0 text-[64px] font-bold text-[#aab4bf]">
                            Esperando orden de producción
                        </p>
                        <p className="m-0 text-[30px] text-[#8b96a3]">
                            La pantalla cambia sola en cuanto se abra una orden en esta prensa
                        </p>
                    </div>
                )}
            </main>

            <footer className="flex items-end gap-[72px] border-t border-[#232a32] px-16 py-7">
                {order && (
                    <>
                        <Fact label="Orden">{order.number}</Fact>
                        <Fact label="Troquel">{order.die.name}</Fact>
                        <Fact label="Lote" mono>
                            {order.lot}
                        </Fact>
                        <Fact label="Última hora">
                            {order.lastHour === null ? "Sin horas" : hourLabel(order.lastHour)}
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
                    <span className="ml-auto rounded-full bg-[#7f1d1d] px-5 py-2 text-[24px] font-semibold text-[#fecaca]">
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
        <Stage>
            <Header pressNumber={pressNumber} now={now} />
            <main className="flex flex-1 flex-col items-center justify-center gap-6 px-16 text-center">
                <p className="m-0 text-[72px] font-bold text-[#fca5a5]">{title}</p>
                <p className="m-0 text-[34px] text-[#8b96a3]">{detail}</p>
            </main>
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
    usePressEvents(pressNumber, key, () => void revalidator.revalidate())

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

    if (screen.kind === "ok") return <Board display={screen.display} now={now} offline={false} />
    if (screen.kind === "offline" && lastGood) {
        return <Board display={lastGood} now={now} offline />
    }
    return <Problem pressNumber={pressNumber} kind={screen.kind} now={now} />
}

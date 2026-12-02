import type { ComponentType, ReactNode, SVGProps } from "react"
import { Link } from "react-router"

// The centered card for a screen that cannot show what was asked: an icon, a short title, one
// line and what to do next. The error screen and the page that does not exist share it
export default function MessageCard({
    Icon,
    title,
    message,
    isAlert = false,
    actions,
    footer
}: {
    Icon: ComponentType<SVGProps<SVGSVGElement>>
    title: string
    message: string
    isAlert?: boolean
    actions: ReactNode
    footer?: ReactNode
}) {
    return (
        <div className="flex min-h-[60vh] items-center justify-center p-4">
            <div
                role={isAlert ? "alert" : undefined}
                className="flex max-w-lg flex-col items-center gap-3.5 rounded-2xl border border-line bg-white px-8 py-9 text-center"
            >
                <div className="flex size-16 items-center justify-center rounded-full bg-page">
                    <Icon className="size-8 text-ink-soft" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <h1 className="text-[22px] font-bold">{title}</h1>
                <p className="text-sm leading-relaxed text-ink-soft">{message}</p>
                <div className="mt-1 flex flex-wrap justify-center gap-2.5">{actions}</div>
                {footer}
            </div>
        </div>
    )
}

// The white button of the card, a link to another screen
export function MessageCardLink({ to, children }: { to: string; children: ReactNode }) {
    return (
        <Link
            to={to}
            className="flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
        >
            {children}
        </Link>
    )
}

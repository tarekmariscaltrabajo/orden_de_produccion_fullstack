import type { ComponentType, ReactNode, SVGProps } from "react"
import { Link } from "react-router"

// The centered card for a screen that cannot show what was asked: an icon, a short title, one
// line and what to do next. The error screen and the page that does not exist share it. Bare
// leaves out the frame and the page centering, for a card that goes inside a modal. The frame
// has one width, so every card is the same size whatever its text
export default function MessageCard({
    Icon,
    title,
    message,
    isAlert = false,
    bare = false,
    actions,
    footer
}: {
    Icon: ComponentType<SVGProps<SVGSVGElement>>
    title: string
    message: string
    isAlert?: boolean
    bare?: boolean
    actions: ReactNode
    footer?: ReactNode
}) {
    // In a modal the modal's own title is the h2
    const Heading = bare ? "h3" : "h1"
    const card = (
        <div
            role={isAlert ? "alert" : undefined}
            className={`flex flex-col items-center gap-3.5 text-center ${
                bare ? "py-4" : "w-110 max-w-full rounded-2xl border border-line bg-white px-8 py-9"
            }`}
        >
            <div className="flex size-16 items-center justify-center rounded-full bg-page">
                <Icon className="size-8 text-ink-soft" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <Heading className="text-[22px] font-bold">{title}</Heading>
            <p className="text-sm leading-relaxed text-ink-soft">{message}</p>
            <div className="mt-1 flex flex-wrap justify-center gap-2.5">{actions}</div>
            {footer}
        </div>
    )

    if (bare) return card
    return <div className="flex min-h-[60vh] items-center justify-center p-4">{card}</div>
}

// The white button of the card, a link to another screen
export function MessageCardLink({ to, children }: { to: string; children: ReactNode }) {
    return (
        <Link
            to={to}
            className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
        >
            {children}
        </Link>
    )
}

import type { ReactNode } from "react"

// A white card of a detail screen, with its title and, at its right, a short note
export function SectionCard({
    title,
    aside,
    children
}: {
    title: ReactNode
    aside?: ReactNode
    children: ReactNode
}) {
    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">{title}</h2>
                {aside && <p className="text-sm text-ink-soft">{aside}</p>}
            </div>
            {children}
        </section>
    )
}

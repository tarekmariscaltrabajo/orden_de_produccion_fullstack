import { Link, useLoaderData } from "react-router"
import type { traceSearchLoader } from "../loaders/traceabilityLoaders"
import type { TraceMatch } from "../types/traceability"
import { describeMatch, traceAddress } from "../utils/trace"

export default function TraceSearch() {
    const { search, matches, similar } = useLoaderData<typeof traceSearchLoader>()

    if (!matches) {
        return (
            <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5 text-sm">
                <h2 className="text-lg font-bold">Qué se puede buscar</h2>
                <ul className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
                    {[
                        ["Un folio", "9172", "Todo lo que hizo el rollo, subfolio por subfolio"],
                        ["Un subfolio", "9172.2", "La orden que usó ese tramo del rollo"],
                        ["Un lote", "3420419172", "De qué rollo salió y qué piezas dio"],
                        ["Un número de orden", "9916", "Su rollo, su lote y lo que hizo"],
                        ["Una factura", "65062", "Los rollos que llegaron en ella"],
                        ["Un número de parte", "ESB3004I-AA", "Los lotes de los que salió"]
                    ].map(([what, example, gives]) => (
                        <li
                            key={what}
                            className="flex flex-col gap-1 rounded-lg border border-line bg-page p-3.5"
                        >
                            <span className="font-semibold">
                                {what} · <span className="font-mono">{example}</span>
                            </span>
                            <span className="text-ink-soft">{gives}</span>
                        </li>
                    ))}
                </ul>
            </div>
        )
    }

    if (matches.length === 0 && similar.length === 0) {
        return (
            <p className="rounded-xl border border-line bg-white p-5 text-sm text-ink-soft">
                Ningún folio, lote, orden, factura ni número de parte coincide con «{search}», ni
                empieza así o lo contiene.
            </p>
        )
    }

    return matches.length > 0 ? (
        <MatchList title={`«${search}» coincide con ${matches.length} · elige`} matches={matches} />
    ) : (
        <MatchList
            title={`Nada coincide completo con «${search}». Lo que se parece:`}
            matches={similar}
        />
    )
}

// Each match opens its chain, with what it is in full in the field
function MatchList({ title, matches }: { title: string; matches: TraceMatch[] }) {
    return (
        <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-white">
            <h2 className="bg-page px-5 py-3 text-sm font-semibold text-ink-soft">{title}</h2>
            <ul>
                {matches.map((match) => {
                    const { kind, value, detail } = describeMatch(match)
                    return (
                        <li
                            key={`${match.kind}-${value}-${detail}`}
                            className="border-t border-line"
                        >
                            <Link
                                to={traceAddress(match, value)}
                                className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-accent-soft/50"
                            >
                                <span className="w-36 text-xs font-bold tracking-wide text-accent uppercase">
                                    {kind}
                                </span>
                                <span className="font-mono font-semibold">{value}</span>
                                <span className="text-sm text-ink-soft">{detail}</span>
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}

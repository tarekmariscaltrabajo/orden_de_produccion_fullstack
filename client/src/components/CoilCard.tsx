import { CheckCircleIcon, ExclamationCircleIcon } from "@heroicons/react/24/outline"
import { Link } from "react-router"
import type { coilForOrderLoader } from "../loaders/orderLoaders"
import { formatGrossWeight, formatNumber } from "../utils/format"
import { coilProblemMessage } from "../utils/orderMessages"
import CoilStatusBadge from "./CoilStatusBadge"

type CoilCardProps = {
    result: Awaited<ReturnType<typeof coilForOrderLoader>>
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className="text-sm font-semibold tabular-nums">{children}</dd>
        </div>
    )
}

function Frame({
    ok,
    title,
    children
}: {
    ok: boolean
    title: React.ReactNode
    children: React.ReactNode
}) {
    const Icon = ok ? CheckCircleIcon : ExclamationCircleIcon
    return (
        <div
            role="status"
            className={`flex flex-col gap-3 rounded-xl border px-4 py-3.5 ${
                ok ? "border-success/30 bg-success-bg/50" : "border-error/30 bg-error/5"
            }`}
        >
            <div className="flex items-start gap-2.5">
                <Icon
                    className={`mt-px size-5 shrink-0 ${ok ? "text-success" : "text-error"}`}
                    strokeWidth={2}
                    aria-hidden="true"
                />
                <div className="flex min-w-0 flex-col gap-1">{title}</div>
            </div>
            {children}
        </div>
    )
}

// Under the folio: the coil it names, or why it cannot go in this order. Red stops the order
export default function CoilCard({ result }: CoilCardProps) {
    if (result.state === "invalid") return null

    if (result.state === "failed") {
        return (
            <Frame ok={false} title={<p className="text-sm">No se pudo revisar el rollo.</p>}>
                {null}
            </Frame>
        )
    }

    if (result.state === "notFound") {
        return (
            <Frame
                ok={false}
                title={
                    <>
                        <p className="text-[15px] font-bold">
                            Rollo <span className="font-mono">{result.folio}</span>
                        </p>
                        <p className="text-sm text-error">
                            No hay ningún rollo con ese folio. Revisa la etiqueta, o{" "}
                            <Link to="/aceros/rollos/nuevo" className="font-semibold underline">
                                regístralo primero en Aceros
                            </Link>
                            .
                        </p>
                    </>
                }
            >
                {null}
            </Frame>
        )
    }

    const { check } = result
    const { coil } = check
    const message = check.problem
        ? coilProblemMessage(check.problem)
        : coil.status === "partial"
          ? "Ya se usó antes: sigue con lo que le quedó."
          : "Arranca con todo su peso."

    return (
        <Frame
            ok={check.usable}
            title={
                <>
                    <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                        <span>
                            Rollo <span className="font-mono">{coil.folio}</span>
                        </span>
                        <CoilStatusBadge status={coil.status} />
                    </p>
                    <p className={`text-sm ${check.usable ? "text-success" : "text-error"}`}>
                        {message}
                    </p>
                </>
            }
        >
            {check.usable && (
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3 sm:pl-7.5">
                    <Fact label="Material">
                        <span className="font-mono">{coil.material.code}</span>
                    </Fact>
                    <Fact label="Peso disponible">{formatNumber(check.startWeightKg, 2)} kg</Fact>
                    <Fact label="Gross weight">
                        <span className="font-mono">{formatGrossWeight(coil.grossWeightKg)}</span>
                    </Fact>
                </dl>
            )}
        </Frame>
    )
}

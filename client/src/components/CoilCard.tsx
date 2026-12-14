import {
    CheckCircleIcon,
    ExclamationCircleIcon,
    ExclamationTriangleIcon
} from "@heroicons/react/24/outline"
import { Link } from "react-router"
import { useCan } from "../hooks/useCan"
import type { coilForOrderLoader } from "../loaders/orderLoaders"
import { formatGrossWeight, formatNumber } from "../utils/format"
import type { OtherMaterial } from "../types/order"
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

// Green: it can go. Amber: it can go, with an authorization. Red: it cannot
type Tone = "ok" | "warning" | "error"

const tones: Record<Tone, { icon: typeof CheckCircleIcon; frame: string; text: string }> = {
    ok: {
        icon: CheckCircleIcon,
        frame: "border-success/30 bg-success-bg/50",
        text: "text-success"
    },
    warning: {
        icon: ExclamationTriangleIcon,
        frame: "border-warning/40 bg-warning-bg/50",
        text: "text-warning-text"
    },
    error: { icon: ExclamationCircleIcon, frame: "border-error/30 bg-error/5", text: "text-error" }
}

function Frame({
    tone,
    title,
    children
}: {
    tone: Tone
    title: React.ReactNode
    children: React.ReactNode
}) {
    const { icon: Icon, frame, text } = tones[tone]
    return (
        <div role="status" className={`flex flex-col gap-3 rounded-xl border px-4 py-3.5 ${frame}`}>
            <div className="flex items-start gap-2.5">
                <Icon
                    className={`mt-px size-5 shrink-0 ${text}`}
                    strokeWidth={2}
                    aria-hidden="true"
                />
                <div className="flex min-w-0 flex-col gap-1">{title}</div>
            </div>
            {children}
        </div>
    )
}

// A coil of another material than the die's: whose material it is, and that the plant must
// authorize it
function OtherMaterialMessage({ otherMaterial }: { otherMaterial: OtherMaterial }) {
    const { coilMaterial, coilMaterialDie, dieMaterial } = otherMaterial
    return (
        <p className="text-sm leading-snug text-warning-text">
            Es de <span className="font-mono font-semibold">{coilMaterial.code}</span>
            {coilMaterialDie && (
                <>
                    , el material de <span className="font-mono">{coilMaterialDie.name}</span>
                </>
            )}
            . Este troquel usa <span className="font-mono font-semibold">{dieMaterial.code}</span>.
            Solo se puede con autorización de la planta.
        </p>
    )
}

// Under the folio: the coil it names, or why it cannot go in this order. Red stops the order;
// amber lets it go once someone authorizes it
export default function CoilCard({ result }: CoilCardProps) {
    const canRegister = useCan()("manage_coils")
    if (result.state === "invalid") return null

    if (result.state === "failed") {
        return (
            <Frame tone="error" title={<p className="text-sm">No se pudo revisar el rollo.</p>}>
                {null}
            </Frame>
        )
    }

    if (result.state === "notFound") {
        return (
            <Frame
                tone="error"
                title={
                    <>
                        <p className="text-[15px] font-bold">
                            Rollo <span className="font-mono">{result.folio}</span>
                        </p>
                        <p className="text-sm text-error">
                            No hay ningún rollo con ese folio. Revisa la etiqueta, o{" "}
                            {canRegister ? (
                                <Link to="/aceros/rollos/nuevo" className="font-semibold underline">
                                    regístralo primero en Aceros
                                </Link>
                            ) : (
                                "pide que lo registren primero en Aceros"
                            )}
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
    const { coil, otherMaterial } = check
    const tone: Tone = !check.usable ? "error" : otherMaterial ? "warning" : "ok"
    const message = check.problem
        ? coilProblemMessage(check.problem)
        : coil.status === "partial"
          ? "Ya se usó antes: sigue con lo que le quedó."
          : "Arranca con todo su peso."

    return (
        <Frame
            tone={tone}
            title={
                <>
                    <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                        <span>
                            Rollo <span className="font-mono">{coil.folio}</span>
                        </span>
                        <CoilStatusBadge status={coil.status} />
                    </p>
                    {otherMaterial && check.usable ? (
                        <OtherMaterialMessage otherMaterial={otherMaterial} />
                    ) : (
                        <p className={`text-sm ${tones[tone].text}`}>{message}</p>
                    )}
                </>
            }
        >
            {check.usable && (
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3 sm:pl-7.5">
                    <Fact label="Material">
                        <span className={`font-mono ${otherMaterial ? "text-warning-text" : ""}`}>
                            {coil.material.code}
                        </span>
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

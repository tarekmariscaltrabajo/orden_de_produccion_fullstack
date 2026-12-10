import { useEffect, useState } from "react"
import { Form, Link, useFetcher, useNavigation } from "react-router"
import type { OrderFormErrors } from "../actions/orderActions"
import { useFieldErrors } from "../hooks/useFieldErrors"
import type {
    coilForOrderLoader,
    orderNumberLoader,
    orderPreviewLoader
} from "../loaders/orderLoaders"
import { centerPieces, dieType } from "../types/die"
import type { Die } from "../types/die"
import { NewOrderFormSchema, SHIFTS, type Shift } from "../types/order"
import { positionLabels } from "../types/partNumber"
import { takenNumberMessage } from "../utils/orderMessages"
import { plantToday, SHIFT_1_END, SHIFT_1_START, suggestedShift } from "../utils/shift"
import CoilCard from "./CoilCard"
import CoilFolioField from "./CoilFolioField"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"
import OrderPlanPanel from "./OrderPlanPanel"

type NewOrderFormProps = {
    dies: Die[]
    errors?: OrderFormErrors
}

const inputClass = `h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${invalidField}`

// A choice that turns blue when picked, like the die's type and presses
const choiceClass =
    "btn-option flex cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"

// The number and the folio are checked once the user stops typing for a moment
const CHECK_AFTER_MS = 300

const shiftHours: Record<Shift, string> = {
    1: `turno 1 de ${SHIFT_1_START}:00 a ${SHIFT_1_END}:00`,
    2: `turno 2 de ${SHIFT_1_END}:00 a ${SHIFT_1_START}:00`
}

function Required() {
    return (
        <>
            {" "}
            <span aria-hidden="true" className="text-required">
                *
            </span>
        </>
    )
}

// The presses an order can pick for a die: its active ones, in number order
const activePresses = (die?: Die) => (die?.presses ?? []).filter((press) => press.isActive)

export default function NewOrderForm({ dies, errors: actionErrors }: NewOrderFormProps) {
    const navigation = useNavigation()
    const isSubmitting = navigation.state === "submitting"
    const { errors, onChange, onBlur, clearError } = useFieldErrors<keyof OrderFormErrors>(
        NewOrderFormSchema.entries,
        actionErrors
    )

    const [today] = useState(() => plantToday())
    const [suggested] = useState(() => suggestedShift())
    const [shift, setShift] = useState<Shift>(suggested)
    const [number, setNumber] = useState("")
    const [dieId, setDieId] = useState("")
    const [pressId, setPressId] = useState("")
    const [folio, setFolio] = useState("")
    // While the list of coils is open the user is still choosing: the card waits
    const [isChoosing, setIsChoosing] = useState(false)

    const die = dies.find((option) => String(option.id) === dieId)
    const presses = activePresses(die)

    function pickDie(id: string) {
        setDieId(id)
        clearError("dieId")
        // A die that runs on one press only takes that one
        const next = activePresses(dies.find((option) => String(option.id) === id))
        if (next.length === 1) {
            setPressId(String(next[0].id))
            clearError("pressId")
        } else if (!next.some((press) => String(press.id) === pressId)) {
            setPressId("")
        }
    }

    // The order that already has the number, once the user stops typing: the warning shows
    // before saving. Saving still checks it, in case someone takes the number meanwhile
    const numberFetcher = useFetcher<typeof orderNumberLoader>()
    const loadNumber = numberFetcher.load
    const typedNumber = number.trim()
    useEffect(() => {
        if (!/^\d+$/.test(typedNumber)) return
        const timer = setTimeout(
            () => loadNumber(`/ordenes/nueva/numero?numero=${typedNumber}`),
            CHECK_AFTER_MS
        )
        return () => clearTimeout(timer)
    }, [typedNumber, loadNumber])

    // Only the answer for the number on screen counts
    const takenBy =
        numberFetcher.data?.state === "taken" && String(numberFetcher.data.number) === typedNumber
            ? numberFetcher.data.order
            : undefined
    const numberErrors = takenBy
        ? [
              <>
                  {takenNumberMessage(takenBy)}{" "}
                  <Link
                      to={`/ordenes/${takenBy.id}`}
                      className="whitespace-nowrap underline underline-offset-2"
                  >
                      Ver orden
                  </Link>
              </>
          ]
        : errors.number

    // The coil the folio names, checked against the picked die
    const coilFetcher = useFetcher<typeof coilForOrderLoader>()
    const loadCoil = coilFetcher.load
    const typedFolio = folio.trim()
    useEffect(() => {
        if (!/^\d+$/.test(typedFolio)) return
        const timer = setTimeout(() => {
            const params = new URLSearchParams({ folio: typedFolio })
            if (dieId) params.set("dieId", dieId)
            loadCoil(`/ordenes/nueva/rollo?${params}`)
        }, CHECK_AFTER_MS)
        return () => clearTimeout(timer)
    }, [typedFolio, dieId, loadCoil])

    // Only the answer for the folio on screen counts
    const coilResult =
        coilFetcher.data &&
        "folio" in coilFetcher.data &&
        String(coilFetcher.data.folio) === typedFolio
            ? coilFetcher.data
            : undefined
    const coilUsable = coilResult?.state === "found" && coilResult.check.usable
    // A coil of another material than the die's: the order needs who authorized it and why
    const needsAuthorization = coilUsable && coilResult.check.otherMaterial !== null
    const showAuthorization =
        needsAuthorization ||
        Boolean(errors.otherMaterialAuthorizedBy || errors.otherMaterialReason)

    // What the server would save, once everything is picked and the coil can be used
    const previewFetcher = useFetcher<typeof orderPreviewLoader>()
    const loadPreview = previewFetcher.load
    const complete = Boolean(dieId && pressId && coilUsable)
    useEffect(() => {
        if (!complete) return
        const params = new URLSearchParams({
            dieId,
            pressId,
            shift: String(shift),
            coilFolio: typedFolio
        })
        loadPreview(`/ordenes/nueva/calculo?${params}`)
    }, [complete, dieId, pressId, shift, typedFolio, loadPreview])

    const coilError =
        errors.coilFolio ??
        (coilResult && coilResult.state !== "invalid" && !coilUsable ? [] : undefined)

    return (
        <div className="flex flex-wrap items-start gap-5">
            <Form
                id="new-order"
                method="post"
                noValidate
                onChange={onChange}
                onBlur={onBlur}
                className="flex min-w-0 flex-[999_1_520px] flex-col gap-5"
            >
                <fieldset className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <legend className="contents">
                        <span className="flex flex-col">
                            <span className="text-lg font-bold">Orden</span>
                            <span className="text-sm font-normal text-ink-soft">
                                Los datos de arriba del papel
                            </span>
                        </span>
                    </legend>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <label htmlFor="number" className="text-sm font-semibold">
                                Número de orden
                                <Required />
                            </label>
                            <input
                                id="number"
                                name="number"
                                inputMode="numeric"
                                autoComplete="off"
                                value={number}
                                onChange={(event) => setNumber(event.target.value)}
                                aria-required="true"
                                aria-invalid={Boolean(numberErrors)}
                                aria-describedby="number-help number-error"
                                className={`${inputClass} font-mono text-[15px] font-semibold`}
                            />
                            <FieldError
                                id="number-error"
                                messages={numberErrors}
                                help="El del papel. No se puede repetir."
                                helpId="number-help"
                            />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <span className="text-sm font-semibold">Fecha</span>
                            <p className="flex h-11 items-center rounded-lg bg-page px-3 text-sm">
                                {today.label}
                            </p>
                            <p className="text-xs text-ink-soft">
                                Hoy, la pone la app. Día juliano {today.julian}.
                            </p>
                        </div>
                    </div>
                    <div
                        role="radiogroup"
                        aria-labelledby="shift-label"
                        className="flex flex-col gap-1.5"
                    >
                        <span id="shift-label" className="text-sm font-semibold">
                            Turno
                            <Required />
                        </span>
                        <div className="flex gap-2">
                            {SHIFTS.map((option) => (
                                <label
                                    key={option}
                                    className={`${choiceClass} h-11 border-line-strong px-4.5`}
                                >
                                    <input
                                        type="radio"
                                        name="shift"
                                        value={option}
                                        checked={shift === option}
                                        onChange={() => setShift(option)}
                                        className="sr-only"
                                    />
                                    Turno {option}
                                </label>
                            ))}
                        </div>
                        <p className="text-xs text-ink-soft">
                            Propuesto por la hora: {shiftHours[suggested]}. Cámbialo si hace falta.
                        </p>
                    </div>
                </fieldset>

                <fieldset className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <legend className="contents">
                        <span className="flex flex-col">
                            <span className="text-lg font-bold">Troquel y prensa</span>
                            <span className="text-sm font-normal text-ink-soft">
                                El troquel dice qué números de parte salen
                            </span>
                        </span>
                    </legend>
                    <div className="flex min-w-0 flex-col gap-1.5">
                        <label htmlFor="dieId" className="text-sm font-semibold">
                            Troquel
                            <Required />
                        </label>
                        <select
                            id="dieId"
                            name="dieId"
                            value={dieId}
                            onChange={(event) => pickDie(event.target.value)}
                            aria-required="true"
                            aria-invalid={Boolean(errors.dieId)}
                            aria-describedby="dieId-help dieId-error"
                            className={`${inputClass} font-mono`}
                        >
                            <option value="">Elige un troquel</option>
                            {dies.map((option) => (
                                <option key={option.id} value={option.id}>
                                    {option.name}
                                </option>
                            ))}
                        </select>
                        <FieldError
                            id="dieId-error"
                            messages={errors.dieId}
                            help="Solo troqueles activos con sus números de parte y prensas."
                            helpId="dieId-help"
                        />
                    </div>
                    {die && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
                            <span className="rounded-md bg-accent-soft px-2 py-1 font-semibold text-accent">
                                {die.kind === "LR"
                                    ? "LR · 1 IZQ + 1 DER por golpe"
                                    : `${dieType(die.kind, die.piecesPerStroke)} · ${centerPieces(die.piecesPerStroke)} por golpe`}
                            </span>
                            {die.partNumbers
                                .filter((part) => part.isActive)
                                .map((part) => (
                                    <span key={part.id} className="text-ink-soft">
                                        {positionLabels[part.position]}{" "}
                                        <span className="font-mono text-ink">{part.code}</span>
                                    </span>
                                ))}
                        </div>
                    )}
                    <div
                        role="radiogroup"
                        aria-labelledby="press-label"
                        className="flex flex-col gap-1.5"
                    >
                        <span id="press-label" className="text-sm font-semibold">
                            Prensa
                            <Required />
                        </span>
                        {die ? (
                            <div className="flex flex-wrap gap-1.5">
                                {presses.map((press) => (
                                    <label
                                        key={press.id}
                                        className={`${choiceClass} size-12 ${
                                            errors.pressId ? "border-error" : "border-line-strong"
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="pressId"
                                            value={press.id}
                                            checked={pressId === String(press.id)}
                                            onChange={() => {
                                                setPressId(String(press.id))
                                                clearError("pressId")
                                            }}
                                            aria-label={`Prensa ${press.number}`}
                                            className="sr-only"
                                        />
                                        {press.number}
                                    </label>
                                ))}
                            </div>
                        ) : (
                            <p className="flex h-12 items-center rounded-lg bg-page px-3 text-sm text-ink-soft">
                                Elige primero el troquel.
                            </p>
                        )}
                        <FieldError
                            id="pressId-error"
                            messages={errors.pressId}
                            help="Solo las prensas donde corre este troquel."
                            helpId="pressId-help"
                        />
                    </div>
                </fieldset>

                <fieldset className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5">
                    <legend className="contents">
                        <span className="flex flex-col">
                            <span className="text-lg font-bold">Rollo</span>
                            <span className="text-sm font-normal text-ink-soft">
                                {die?.material ? (
                                    <>
                                        Este troquel usa{" "}
                                        <span className="font-mono font-semibold text-ink">
                                            {die.material.code}
                                        </span>
                                    </>
                                ) : die ? (
                                    "Este troquel no tiene material todavía: cualquier rollo sirve"
                                ) : (
                                    "El troquel dice de qué material va el rollo"
                                )}
                            </span>
                        </span>
                    </legend>
                    <div className="flex min-w-0 flex-col gap-1.5">
                        <label htmlFor="coilFolio" className="text-sm font-semibold">
                            Folio del rollo
                            <Required />
                        </label>
                        <CoilFolioField
                            value={folio}
                            onChange={(value) => {
                                setFolio(value)
                                clearError("coilFolio")
                            }}
                            dieId={dieId}
                            dieMaterialCode={die?.material?.code}
                            invalid={Boolean(coilError)}
                            describedBy="coilFolio-help coilFolio-error coil-card"
                            onListToggle={setIsChoosing}
                        />
                        <FieldError
                            id="coilFolio-error"
                            messages={errors.coilFolio}
                            help="El de la etiqueta del rollo que se va a montar, o parte de su material para buscarlo."
                            helpId="coilFolio-help"
                        />
                    </div>
                    <div id="coil-card" aria-live="polite">
                        {coilResult && !isChoosing && <CoilCard result={coilResult} />}
                    </div>
                    {showAuthorization && (
                        <>
                            {needsAuthorization && (
                                <input type="hidden" name="otherMaterial" value="1" />
                            )}
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <label
                                    htmlFor="otherMaterialAuthorizedBy"
                                    className="text-sm font-semibold"
                                >
                                    Quién autorizó
                                    <Required />
                                </label>
                                <input
                                    id="otherMaterialAuthorizedBy"
                                    name="otherMaterialAuthorizedBy"
                                    autoComplete="off"
                                    maxLength={80}
                                    placeholder="Nombre"
                                    aria-required="true"
                                    aria-invalid={Boolean(errors.otherMaterialAuthorizedBy)}
                                    aria-describedby="authorizedBy-help authorizedBy-error"
                                    className={`${inputClass} max-w-105`}
                                />
                                <FieldError
                                    id="authorizedBy-error"
                                    messages={errors.otherMaterialAuthorizedBy}
                                    help="El nombre de quien lo aprobó en planta."
                                    helpId="authorizedBy-help"
                                />
                            </div>
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <label
                                    htmlFor="otherMaterialReason"
                                    className="text-sm font-semibold"
                                >
                                    Motivo
                                    <Required />
                                </label>
                                <textarea
                                    id="otherMaterialReason"
                                    name="otherMaterialReason"
                                    rows={2}
                                    maxLength={255}
                                    placeholder="Por qué se usa este rollo"
                                    aria-required="true"
                                    aria-invalid={Boolean(errors.otherMaterialReason)}
                                    aria-describedby="reason-help reason-error"
                                    className={`${inputClass} h-auto resize-y py-2.5`}
                                />
                                <FieldError
                                    id="reason-error"
                                    messages={errors.otherMaterialReason}
                                    help="Corto. Sin los dos no se puede crear la orden."
                                    helpId="reason-help"
                                />
                            </div>
                        </>
                    )}
                </fieldset>
            </Form>

            <aside className="flex min-w-0 flex-[1_1_330px] flex-col gap-4 lg:sticky lg:top-6">
                <OrderPlanPanel
                    result={complete ? previewFetcher.data : undefined}
                    isLoading={complete && previewFetcher.state === "loading"}
                />
                <div className="flex justify-end gap-2.5">
                    <Link
                        to="/ordenes"
                        className="btn-secondary flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
                    >
                        Cancelar
                    </Link>
                    <button
                        type="submit"
                        form="new-order"
                        disabled={isSubmitting}
                        className="btn-primary h-11 cursor-pointer rounded-lg bg-accent px-4.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        Crear orden
                    </button>
                </div>
            </aside>
        </div>
    )
}

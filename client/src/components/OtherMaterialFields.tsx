import { useEffect, useRef, useState } from "react"
import type { NewOrderAnswer, OrderFormErrors } from "../actions/orderActions"
import { useCan } from "../hooks/useCan"
import { useCountdown } from "../hooks/useCountdown"
import { normalUsername } from "../types/user"
import FieldError from "./FieldError"
import { invalidField } from "./fieldStyles"
import PasswordField from "./session/PasswordField"
import { PIN_LENGTH } from "./session/PinField"
import { WaitMessage } from "./session/SignInFrame"

type OtherMaterialFieldsProps = {
    errors: OrderFormErrors
    wait?: NewOrderAnswer["wait"]
}

const inputClass = `h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`

const Required = () => (
    <span aria-hidden="true" className="text-required">
        *
    </span>
)

// What a coil of another material asks for: why, and somebody who can authorize it. If it is
// who creates the order, only why. If not, somebody who can writes their user and PIN here,
// and the order stays of who creates it
export default function OtherMaterialFields({ errors, wait }: OtherMaterialFieldsProps) {
    const isOwn = useCan()("authorize_material")
    const [withPassword, setWithPassword] = useState(false)
    const [username, setUsername] = useState("")
    const [secret, setSecret] = useState("")
    const secretRef = useRef<HTMLInputElement>(null)

    // The wait is of one user: somebody else can authorize meanwhile
    const left = useCountdown(wait)
    const isWaiting = left > 0 && normalUsername(username) === wait?.username
    const secretErrors = isWaiting
        ? [<WaitMessage key="wait" left={left} total={wait!.seconds} />]
        : errors.authorizerSecret

    // A wrong PIN is written again from the start
    const refusal = wait ?? errors.authorizerSecret
    const [lastRefusal, setLastRefusal] = useState(refusal)
    if (refusal !== lastRefusal) {
        setLastRefusal(refusal)
        if (refusal) setSecret("")
    }
    // The first field with something wrong, which after a wrong PIN is the PIN
    useEffect(() => {
        if (!refusal) return
        secretRef.current?.form?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()
    }, [refusal])

    function changeMode() {
        setWithPassword(!withPassword)
        setSecret("")
    }

    return (
        <>
            <input
                type="hidden"
                name="authorizeWith"
                value={isOwn ? "own" : withPassword ? "password" : "pin"}
            />
            <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="otherMaterialReason" className="text-sm font-semibold">
                    Motivo <Required />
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
                    help={isOwn ? "La autorización queda a tu nombre." : "Corto."}
                    helpId="reason-help"
                />
            </div>
            {!isOwn && (
                <fieldset className="flex min-w-0 flex-col gap-3 border-t border-line pt-4">
                    <legend className="contents">
                        <span className="flex flex-col">
                            <span className="text-[15px] font-bold">Quién lo autoriza</span>
                            <span className="text-sm font-normal text-ink-soft">
                                Alguien que pueda autorizarlo pone aquí su usuario y su PIN. La
                                orden sigue siendo tuya.
                            </span>
                        </span>
                    </legend>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-4">
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <label htmlFor="authorizerUsername" className="text-sm font-semibold">
                                Usuario <Required />
                            </label>
                            <input
                                id="authorizerUsername"
                                name="authorizerUsername"
                                value={username}
                                onChange={(event) => setUsername(event.target.value)}
                                maxLength={60}
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                aria-required="true"
                                aria-invalid={Boolean(errors.authorizerUsername)}
                                aria-describedby="authorizerUsername-error"
                                className={inputClass}
                            />
                            <FieldError
                                id="authorizerUsername-error"
                                messages={errors.authorizerUsername}
                            />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1.5">
                            {withPassword ? (
                                <PasswordField
                                    id="authorizerSecret"
                                    name="authorizerSecret"
                                    label="Contraseña"
                                    value={secret}
                                    onChange={setSecret}
                                    isInvalid={Boolean(secretErrors)}
                                    errorId="authorizerSecret-error"
                                    inputRef={secretRef}
                                    autoComplete="off"
                                />
                            ) : (
                                <>
                                    <label
                                        htmlFor="authorizerSecret"
                                        className="text-sm font-semibold"
                                    >
                                        PIN <Required />
                                    </label>
                                    {/* Hidden by its look and not as a password, so the browser
                                        does not offer to keep it in a shared computer */}
                                    <input
                                        ref={secretRef}
                                        id="authorizerSecret"
                                        name="authorizerSecret"
                                        value={secret}
                                        onChange={(event) =>
                                            setSecret(
                                                event.target.value
                                                    .replace(/[^0-9]/g, "")
                                                    .slice(0, PIN_LENGTH)
                                            )
                                        }
                                        inputMode="numeric"
                                        autoComplete="off"
                                        aria-required="true"
                                        aria-invalid={Boolean(secretErrors)}
                                        aria-describedby="authorizerSecret-error"
                                        className={`${inputClass} tracking-widest [-webkit-text-security:disc]`}
                                    />
                                </>
                            )}
                            <FieldError id="authorizerSecret-error" messages={secretErrors} />
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={changeMode}
                        className="cursor-pointer self-start rounded text-[13px] font-semibold text-accent underline"
                    >
                        {withPassword
                            ? "Autorizar con PIN"
                            : "Autoriza un administrador, con contraseña"}
                    </button>
                </fieldset>
            )}
        </>
    )
}

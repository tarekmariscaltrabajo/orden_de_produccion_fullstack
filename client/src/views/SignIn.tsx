import { useEffect, useRef, useState } from "react"
import { Form, useActionData, useNavigation, useRevalidator, useSubmit } from "react-router"
import type { signInAction } from "../actions/authActions"
import Keypad from "../components/session/Keypad"
import PasswordField from "../components/session/PasswordField"
import PinField, { PIN_LENGTH } from "../components/session/PinField"
import { SignInErrorLine, SignInFrame, WaitMessage } from "../components/session/SignInFrame"
import { invalidField } from "../components/fieldStyles"
import { useCountdown } from "../hooks/useCountdown"
import { onOtherTab } from "../utils/session"

const ERROR_ID = "sign-in-error"

// Username and PIN, with keys for the plant's shared tablets: the fourth digit signs in. An
// administrator signs in with a password instead
export default function SignIn() {
    const answer = useActionData<typeof signInAction>()
    const isSubmitting = useNavigation().state !== "idle"
    const submit = useSubmit()
    const [username, setUsername] = useState("")
    const [secret, setSecret] = useState("")
    const [withPassword, setWithPassword] = useState(false)
    const usernameRef = useRef<HTMLInputElement>(null)
    const secretRef = useRef<HTMLInputElement>(null)

    // Each wrong answer empties the PIN, ready to be written again, and keeps the user. The red
    // goes away as soon as something is written
    const [lastAnswer, setLastAnswer] = useState(answer)
    const [isErrorSeen, setIsErrorSeen] = useState(false)
    if (answer !== lastAnswer) {
        setLastAnswer(answer)
        setIsErrorSeen(false)
        setSecret("")
    }
    // The wait is of one user: it stays while they write, and somebody else does not see it
    const wait = answer?.error.wait
    const left = useCountdown(wait)
    const isWaiting = left > 0 && username.trim() === wait?.username
    const error = isErrorSeen || (wait && !isWaiting) ? undefined : answer?.error
    const isInvalid = (field: "username" | "secret") => Boolean(error?.fields.includes(field))

    // One try at a time: the fourth digit and an Enter right after it would count as two
    const isSending = useRef(false)
    useEffect(() => {
        isSending.current = false
        if (!answer) return
        const isOnlyUsername = answer.error.fields.join() === "username"
        ;(isOnlyUsername ? usernameRef : secretRef).current?.focus()
    }, [answer])

    // Somebody signed in on another tab: this one goes on to the app too
    const { revalidate } = useRevalidator()
    useEffect(() => onOtherTab(revalidate), [revalidate])

    function writeSecret(value: string) {
        setSecret(value)
        setIsErrorSeen(true)
    }

    function writePin(pin: string) {
        if (isSending.current) return
        writeSecret(pin)
        if (pin.length === PIN_LENGTH && secret.length < PIN_LENGTH) {
            isSending.current = true
            submit({ with: "pin", username, secret: pin }, { method: "post" })
        }
    }

    // The keys write in the PIN whatever had the focus, and close the tablet's keyboard
    function pressKey(pin: string) {
        writePin(pin.slice(0, PIN_LENGTH))
        secretRef.current?.focus()
    }

    function changeMode() {
        setWithPassword(!withPassword)
        setSecret("")
        setIsErrorSeen(true)
        ;(username ? secretRef : usernameRef).current?.focus()
    }

    return (
        <SignInFrame
            footer={
                withPassword
                    ? "¿Olvidaste tu contraseña? Otro administrador te pone una nueva."
                    : "¿Olvidaste tu PIN? Un administrador te pone uno nuevo."
            }
        >
            <h1 className="sr-only">Entrar a la app</h1>
            <Form
                method="post"
                noValidate
                onSubmit={(event) => {
                    if (isSending.current) event.preventDefault()
                    else isSending.current = true
                }}
                className="flex flex-col gap-5"
            >
                <input type="hidden" name="with" value={withPassword ? "password" : "pin"} />
                <div className="flex flex-col gap-1.5">
                    <label
                        htmlFor="username"
                        className={`text-sm font-semibold ${isInvalid("username") ? "text-error" : ""}`}
                    >
                        Usuario
                    </label>
                    <input
                        ref={usernameRef}
                        id="username"
                        name="username"
                        value={username}
                        onChange={(event) => {
                            setUsername(event.target.value)
                            setIsErrorSeen(true)
                        }}
                        // Enter goes on to the PIN while it is missing
                        onKeyDown={(event) => {
                            if (event.key === "Enter" && username.trim() && !secret) {
                                event.preventDefault()
                                secretRef.current?.focus()
                            }
                        }}
                        autoFocus
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={60}
                        aria-required="true"
                        aria-invalid={isInvalid("username")}
                        aria-describedby={ERROR_ID}
                        className={`h-11 rounded-lg border border-line-strong bg-white px-3 text-[15px] focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`}
                    />
                </div>

                {withPassword ? (
                    <PasswordField
                        key="password"
                        id="secret"
                        name="secret"
                        label="Contraseña"
                        value={secret}
                        onChange={writeSecret}
                        isInvalid={isInvalid("secret")}
                        errorId={ERROR_ID}
                        inputRef={secretRef}
                        autoComplete="off"
                    />
                ) : (
                    <PinField
                        key="pin"
                        id="secret"
                        name="secret"
                        label="PIN"
                        value={secret}
                        onChange={writePin}
                        isInvalid={isInvalid("secret")}
                        errorId={ERROR_ID}
                        inputRef={secretRef}
                    />
                )}

                <SignInErrorLine
                    id={ERROR_ID}
                    message={
                        isWaiting ? (
                            <WaitMessage left={left} total={wait!.seconds} />
                        ) : (
                            error?.message
                        )
                    }
                />

                {withPassword ? (
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn-primary h-12 cursor-pointer rounded-lg bg-accent text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        Entrar
                    </button>
                ) : (
                    <Keypad
                        onDigit={(digit) => pressKey(secret + digit)}
                        onErase={() => pressKey(secret.slice(0, -1))}
                        submitLabel="Entrar"
                        isSubmitting={isSubmitting}
                    />
                )}

                <button
                    type="button"
                    onClick={changeMode}
                    className="cursor-pointer self-center rounded px-2 py-1.5 text-[13px] font-semibold text-accent underline"
                >
                    {withPassword ? "Entrar con PIN" : "Soy administrador, entrar con contraseña"}
                </button>
            </Form>
        </SignInFrame>
    )
}

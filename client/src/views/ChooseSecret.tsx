import { useEffect, useRef, useState } from "react"
import { Form, useActionData, useLoaderData, useLocation, useNavigation } from "react-router"
import type { chooseSecretAction } from "../actions/authActions"
import Keypad from "../components/session/Keypad"
import PasswordField from "../components/session/PasswordField"
import PinField from "../components/session/PinField"
import { SignInErrorLine, SignInFrame } from "../components/session/SignInFrame"
import type { chooseSecretLoader } from "../loaders/authLoaders"
import { MIN_PASSWORD, secretNoun } from "../types/user"
import { firstName } from "../utils/person"

const ERROR_ID = "choose-error"

// The first time in, or with a new temporary PIN: they pick their own before using the app
export default function ChooseSecret() {
    const { user } = useLoaderData<typeof chooseSecretLoader>()
    const answer = useActionData<typeof chooseSecretAction>()
    const isSubmitting = useNavigation().state !== "idle"
    const { search } = useLocation()
    const { isAdmin } = user.role
    const [values, setValues] = useState({ secret: "", repeated: "" })
    const [active, setActive] = useState<"secret" | "repeated">("secret")
    const secretRef = useRef<HTMLInputElement>(null)
    const repeatedRef = useRef<HTMLInputElement>(null)
    const focus = (field: "secret" | "repeated") =>
        (field === "secret" ? secretRef : repeatedRef).current?.focus()

    // Something wrong empties both PINs, which cannot be read to correct them. A password can,
    // so it stays
    const [lastAnswer, setLastAnswer] = useState(answer)
    const [isErrorSeen, setIsErrorSeen] = useState(false)
    if (answer !== lastAnswer) {
        setLastAnswer(answer)
        setIsErrorSeen(false)
        if (!isAdmin) setValues({ secret: "", repeated: "" })
    }
    const message = isErrorSeen ? undefined : answer?.error
    useEffect(() => secretRef.current?.focus(), [answer])

    // The fourth digit of the first PIN goes on to the second one
    function write(field: "secret" | "repeated", value: string) {
        setValues((current) => ({ ...current, [field]: value }))
        setIsErrorSeen(true)
        if (!isAdmin && field === "secret" && value.length === 4) focus("repeated")
    }

    function pressDigit(digit: string) {
        focus(active)
        write(active, (values[active] + digit).slice(0, 4))
    }

    // Erasing an empty second PIN goes back to the first one
    function erase() {
        const field = active === "repeated" && !values.repeated ? "secret" : active
        focus(field)
        write(field, values[field].slice(0, -1))
    }

    const shared = { isInvalid: Boolean(message), errorId: ERROR_ID }

    return (
        <SignInFrame
            footer={
                <Form method="post" action={`/salir${search}`}>
                    <button
                        type="submit"
                        className="cursor-pointer rounded px-2 py-1.5 font-semibold underline"
                    >
                        No soy {firstName(user.name)}
                    </button>
                </Form>
            }
        >
            <Form method="post" noValidate className="flex flex-col gap-4">
                <div className="flex flex-col gap-1 text-center">
                    <h1 className="text-lg font-bold">
                        Hola, {firstName(user.name)}. Elige tu {secretNoun(isAdmin)}
                    </h1>
                    <p className="text-[13px] leading-normal text-ink-soft">
                        {isAdmin
                            ? `${MIN_PASSWORD} caracteres o más. La temporal deja de servir.`
                            : "Uno que recuerdes y que no sea fácil, como 1234 o 0000."}
                    </p>
                </div>
                <input type="hidden" name="with" value={isAdmin ? "password" : "pin"} />

                {isAdmin ? (
                    <>
                        <PasswordField
                            id="secret"
                            name="secret"
                            label="Contraseña nueva"
                            value={values.secret}
                            onChange={(value) => write("secret", value)}
                            inputRef={secretRef}
                            autoComplete="new-password"
                            {...shared}
                        />
                        <PasswordField
                            id="repeated"
                            name="repeated"
                            label="Escríbela otra vez"
                            value={values.repeated}
                            onChange={(value) => write("repeated", value)}
                            inputRef={repeatedRef}
                            autoComplete="new-password"
                            {...shared}
                        />
                    </>
                ) : (
                    <div>
                        <PinField
                            id="secret"
                            name="secret"
                            label="PIN nuevo"
                            value={values.secret}
                            onChange={(value) => write("secret", value)}
                            inputRef={secretRef}
                            onFocus={() => setActive("secret")}
                            {...shared}
                        />
                        <PinField
                            id="repeated"
                            name="repeated"
                            label="Escríbelo otra vez"
                            value={values.repeated}
                            onChange={(value) => write("repeated", value)}
                            inputRef={repeatedRef}
                            onFocus={() => setActive("repeated")}
                            {...shared}
                        />
                    </div>
                )}

                <SignInErrorLine id={ERROR_ID} message={message} />

                {isAdmin ? (
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn-primary h-12 cursor-pointer rounded-lg bg-accent text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        Guardar y entrar
                    </button>
                ) : (
                    <Keypad
                        onDigit={pressDigit}
                        onErase={erase}
                        submitLabel="Guardar"
                        isSubmitting={isSubmitting}
                    />
                )}
            </Form>
        </SignInFrame>
    )
}

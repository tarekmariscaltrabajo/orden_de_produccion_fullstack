import { useState, type Ref } from "react"
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline"
import { invalidField } from "../fieldStyles"

type PasswordFieldProps = {
    id: string
    name: string
    label: string
    value: string
    onChange: (value: string) => void
    isInvalid: boolean
    errorId: string
    inputRef?: Ref<HTMLInputElement>
    autoComplete: string
}

// An administrator's password, with the eye to see what is written
export default function PasswordField({
    id,
    name,
    label,
    value,
    onChange,
    isInvalid,
    errorId,
    inputRef,
    autoComplete
}: PasswordFieldProps) {
    const [isShown, setIsShown] = useState(false)
    const Icon = isShown ? EyeSlashIcon : EyeIcon
    const action = isShown ? "Ocultar la contraseña" : "Mostrar la contraseña"
    return (
        <div className="flex flex-col gap-1.5">
            <label
                htmlFor={id}
                className={`text-sm font-semibold ${isInvalid ? "text-error" : ""}`}
            >
                {label}
            </label>
            <div className="relative">
                <input
                    ref={inputRef}
                    id={id}
                    name={name}
                    type={isShown ? "text" : "password"}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    maxLength={200}
                    autoComplete={autoComplete}
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-required="true"
                    aria-invalid={isInvalid}
                    aria-describedby={errorId}
                    className={`h-11 w-full rounded-lg border border-line-strong bg-white pr-11 pl-3 text-[15px] focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none ${invalidField}`}
                />
                <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setIsShown(!isShown)}
                    aria-label={action}
                    title={action}
                    className="absolute top-0 right-0 flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:text-ink"
                >
                    <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
                </button>
            </div>
        </div>
    )
}

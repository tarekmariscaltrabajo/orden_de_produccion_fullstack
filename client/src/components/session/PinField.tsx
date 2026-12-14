import type { Ref } from "react"

export const PIN_LENGTH = 4

type PinFieldProps = {
    id: string
    name: string
    label: string
    value: string
    onChange: (value: string) => void
    isInvalid: boolean
    errorId: string
    inputRef: Ref<HTMLInputElement>
    onFocus?: () => void
}

// A PIN as four dots that fill in. The real field lies over them and cannot be seen: a keyboard
// and a screen reader use it as any other. It is a text field so the browser does not offer to
// keep the PIN in a computer several people share, and inputMode none keeps the tablet's
// keyboard away, as the screen brings its own keys
export default function PinField({
    id,
    name,
    label,
    value,
    onChange,
    isInvalid,
    errorId,
    inputRef,
    onFocus
}: PinFieldProps) {
    return (
        <div className="flex flex-col items-center gap-1">
            <label
                htmlFor={id}
                className={`text-sm font-semibold ${isInvalid ? "text-error" : ""}`}
            >
                {label}
            </label>
            <div className="relative flex rounded-lg px-4 py-2.5 has-focus-visible:bg-accent-soft">
                <input
                    ref={inputRef}
                    id={id}
                    name={name}
                    value={value}
                    onChange={(event) =>
                        onChange(event.target.value.replace(/[^0-9]/g, "").slice(0, PIN_LENGTH))
                    }
                    onFocus={onFocus}
                    // The fourth digit already sent it: an Enter out of habit, with the PIN empty
                    // again, does not change what the screen says
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && !value) event.preventDefault()
                    }}
                    inputMode="none"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={isInvalid}
                    aria-describedby={errorId}
                    className="absolute inset-0 cursor-pointer opacity-0"
                />
                <div aria-hidden="true" className="flex gap-3">
                    {Array.from({ length: PIN_LENGTH }, (_, i) => (
                        <span
                            key={i}
                            className={`size-4 rounded-full border-2 ${
                                isInvalid
                                    ? "border-error"
                                    : i < value.length
                                      ? "border-accent bg-accent"
                                      : "border-ink-soft/60 bg-white"
                            }`}
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}

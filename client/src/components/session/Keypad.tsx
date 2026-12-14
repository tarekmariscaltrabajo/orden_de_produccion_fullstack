import type { MouseEvent } from "react"

type KeypadProps = {
    onDigit: (digit: string) => void
    onErase: () => void
    submitLabel: string
    isSubmitting: boolean
}

const keyClass =
    "btn-secondary h-14 cursor-pointer rounded-[10px] border border-line-strong bg-white font-semibold select-none"

// A press does not take the focus from the PIN
const keepFocus = (event: MouseEvent) => event.preventDefault()

// Keys big enough for a finger, with the one that sends the form at the end
export default function Keypad({ onDigit, onErase, submitLabel, isSubmitting }: KeypadProps) {
    const digit = (value: string) => (
        <button
            key={value}
            type="button"
            onMouseDown={keepFocus}
            onClick={() => onDigit(value)}
            className={`${keyClass} text-xl`}
        >
            {value}
        </button>
    )
    return (
        <div className="grid touch-manipulation grid-cols-3 gap-2.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(digit)}
            <button
                type="button"
                onMouseDown={keepFocus}
                onClick={onErase}
                className={`${keyClass} text-sm`}
            >
                Borrar
            </button>
            {digit("0")}
            <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary h-14 cursor-pointer rounded-[10px] bg-accent text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
                {submitLabel}
            </button>
        </div>
    )
}

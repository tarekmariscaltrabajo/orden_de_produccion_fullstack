import { secretNoun, type SavedUser } from "../types/user"

// The PIN or password to hand over. The server does not keep it: once this card goes away,
// nobody can see it again
export default function TemporarySecretCard({
    saved: { user, temporarySecret },
    onDone
}: {
    saved: SavedUser
    onDone: () => void
}) {
    const { isAdmin } = user.role
    return (
        <div
            role="status"
            className="flex flex-col gap-3 rounded-[10px] border border-stock-line bg-accent-soft/50 px-4 py-3.5"
        >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <p className="min-w-0 text-sm">
                    <span className="block truncate font-semibold">{user.name}</span>
                    <span className="block truncate text-ink-soft">{user.username}</span>
                </p>
                <p
                    className={`font-mono font-semibold ${
                        isAdmin ? "text-xl" : "text-[28px] tracking-[0.12em]"
                    }`}
                >
                    {temporarySecret}
                </p>
            </div>
            <p className="text-[13px] leading-normal text-ink-soft">
                Es su {secretNoun(isAdmin)} temporal. Dásel{isAdmin ? "a" : "o"} ahora: sale una
                sola vez. Al entrar, la app le pide elegir {isAdmin ? "la suya" : "el suyo"}.
            </p>
            <button
                type="button"
                onClick={onDone}
                className="btn-secondary h-11 cursor-pointer self-start rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
            >
                Listo
            </button>
        </div>
    )
}

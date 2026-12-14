import { useShift } from "../../hooks/useShift"
import type { SignedInUser } from "../../types/user"
import { initials } from "../../utils/person"
import ChangePersonForm from "./ChangePersonForm"

// Who is in, at the end of the menu on every screen: everything done is saved with that name
export default function SignedInCard({ user }: { user: SignedInUser }) {
    const shift = useShift()
    return (
        <div className="flex flex-wrap items-center gap-3 border-t border-nav-active px-1.5 pt-4">
            <div className="flex min-w-0 flex-[1_1_10rem] items-center gap-2.5">
                <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-nav-active text-[13px] font-bold text-white"
                >
                    {initials(user.name)}
                </span>
                <p className="flex min-w-0 flex-col">
                    <span className="sr-only">Está dentro: </span>
                    <span title={user.name} className="truncate text-sm font-semibold text-white">
                        {user.name}
                    </span>
                    <span className="truncate text-xs">
                        {user.role.name}
                        {!user.role.isAdmin && ` · turno ${shift}`}
                    </span>
                </p>
            </div>
            <div className="flex-[1_1_10rem]">
                <ChangePersonForm className="h-11 w-full cursor-pointer rounded-lg border border-nav-text/40 px-3 text-[13px] font-semibold text-white transition-colors hover:bg-nav-active">
                    Cambiar de persona
                </ChangePersonForm>
            </div>
        </div>
    )
}

import { useCallback, useState } from "react"
import { Form, Link, useActionData, useLoaderData, useNavigation } from "react-router"
import type { editUserAction } from "../actions/userActions"
import DeactivateUserDialog from "../components/DeactivateUserDialog"
import StatusBadge from "../components/StatusBadge"
import TemporarySecretCard from "../components/TemporarySecretCard"
import UserForm from "../components/UserForm"
import type { editUserLoader } from "../loaders/userLoaders"
import { secretNoun, type SavedUser } from "../types/user"
import { formatSeen } from "../utils/format"

const secondary =
    "btn-secondary h-11 cursor-pointer rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"

export default function EditUser() {
    const { user, roles, isMe, isLastAdmin } = useLoaderData<typeof editUserLoader>()
    const answer = useActionData<typeof editUserAction>()
    const isBusy = useNavigation().state === "submitting"
    const [isDeactivateOpen, setIsDeactivateOpen] = useState(false)
    const closeDeactivate = useCallback(() => setIsDeactivateOpen(false), [])

    // The temporary PIN stays on screen until it is dismissed, or another one takes its place
    const [handed, setHanded] = useState<SavedUser>()
    const saved = answer?.saved
    const isShown = saved?.temporarySecret && saved !== handed

    const { isAdmin } = user.role
    const noun = secretNoun(isAdmin)
    const lastAdmin = "Es el único administrador activo: dale ese rol a alguien más para cambiarlo."
    const locked = isLastAdmin
        ? lastAdmin
        : isMe
          ? "Es tu usuario: otro administrador puede cambiarlo."
          : undefined

    return (
        <section className="flex max-w-xl flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/administracion/usuarios" className="underline">
                        Usuarios
                    </Link>{" "}
                    › Editar usuario
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <h1 title={user.name} className="min-w-0 truncate text-3xl font-bold">
                        {user.name}
                    </h1>
                    <StatusBadge isActive={user.isActive} />
                </div>
                <p className="text-sm text-ink-soft">
                    {user.lastLoginAt
                        ? `Última entrada: ${formatSeen(user.lastLoginAt)}`
                        : "Nunca ha entrado"}
                </p>
            </div>

            {answer?.conflict && (
                <p
                    role="alert"
                    className="rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-sm text-warning-text"
                >
                    {answer.conflict}
                </p>
            )}

            {isShown && <TemporarySecretCard saved={saved} onDone={() => setHanded(saved)} />}

            <div className="rounded-xl border border-line bg-white p-5">
                {/* A new key when the role was saved, so the form starts from what it is now */}
                <UserForm
                    key={user.role.id}
                    user={user}
                    roles={roles}
                    errors={answer?.errors}
                    submitLabel="Guardar cambios"
                    cancelTo="/administracion/usuarios"
                    roleLocked={locked}
                />
            </div>

            <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-bold">Acceso</h2>
                    <p className="text-sm text-ink-soft">
                        {isMe
                            ? `Es tu usuario: otro administrador puede darte una contraseña nueva o desactivarte.`
                            : user.isActive
                              ? `Si olvidó su ${noun}, ponle ${isAdmin ? "una nueva" : "uno nuevo"}. También le quita la espera por intentos fallidos.`
                              : "Está inactivo: no puede entrar. Su nombre sigue en lo que hizo."}
                    </p>
                </div>
                {!isMe && (
                    <Form method="post" className="flex flex-wrap gap-2.5">
                        {user.isActive ? (
                            <>
                                <button
                                    type="submit"
                                    name="intent"
                                    value="reset"
                                    disabled={isBusy}
                                    className={secondary}
                                >
                                    Poner {noun} {isAdmin ? "nueva" : "nuevo"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsDeactivateOpen(true)}
                                    disabled={isBusy || isLastAdmin}
                                    title={isLastAdmin ? lastAdmin : undefined}
                                    className={`${secondary} text-error`}
                                >
                                    Desactivar
                                </button>
                            </>
                        ) : (
                            <button
                                type="submit"
                                name="intent"
                                value="activate"
                                disabled={isBusy}
                                className={secondary}
                            >
                                Activar
                            </button>
                        )}
                    </Form>
                )}
            </section>

            <DeactivateUserDialog
                name={user.name}
                open={isDeactivateOpen}
                onClose={closeDeactivate}
            />
        </section>
    )
}

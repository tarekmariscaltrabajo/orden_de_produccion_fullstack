import { useState } from "react"
import { CheckCircleIcon } from "@heroicons/react/24/outline"
import { Link, useActionData, useLoaderData } from "react-router"
import type { newOrderAction } from "../actions/orderActions"
import NewOrderForm from "../components/NewOrderForm"
import type { newOrderLoader } from "../loaders/orderLoaders"

export default function NewOrder() {
    const { dies } = useLoaderData<typeof newOrderLoader>()
    const actionData = useActionData<typeof newOrderAction>()
    const created = actionData && "created" in actionData ? actionData.created : undefined
    const errors = actionData && "errors" in actionData ? actionData.errors : undefined

    // A new key empties the form, only after an order is saved: an error keeps what was typed
    const [formKey, setFormKey] = useState(0)
    const [lastCreatedId, setLastCreatedId] = useState<number>()
    if (created && created.id !== lastCreatedId) {
        setLastCreatedId(created.id)
        setFormKey(formKey + 1)
    }

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/ordenes" className="underline">
                        Órdenes
                    </Link>{" "}
                    › Nueva orden
                </p>
                <h1 className="text-3xl font-bold">Nueva orden</h1>
            </div>
            {created && (
                <p
                    role="status"
                    className="flex items-start gap-2 rounded-lg bg-success-bg px-3.5 py-2.5 text-sm text-success"
                >
                    <CheckCircleIcon
                        className="size-5 shrink-0"
                        strokeWidth={2}
                        aria-hidden="true"
                    />
                    <span>
                        Se creó la orden{" "}
                        <span className="font-mono font-semibold">{created.number}</span> · lote{" "}
                        <span className="font-mono font-semibold">{created.lot}</span> · subfolio{" "}
                        <span className="font-mono font-semibold">{created.subfolio}</span>
                    </span>
                </p>
            )}
            <NewOrderForm key={formKey} dies={dies} errors={errors} />
        </section>
    )
}

import { Link, useActionData, useLoaderData } from "react-router"
import type { newOrderAction } from "../actions/orderActions"
import NewOrderForm from "../components/NewOrderForm"
import type { newOrderLoader } from "../loaders/orderLoaders"

// Once saved, the new order opens in its detail. An error keeps what was typed
export default function NewOrder() {
    const { dies } = useLoaderData<typeof newOrderLoader>()
    const actionData = useActionData<typeof newOrderAction>()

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
            <NewOrderForm dies={dies} errors={actionData?.errors} wait={actionData?.wait} />
        </section>
    )
}

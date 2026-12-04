import { Link } from "react-router"

// An order named in a sentence, as "la orden 9908": its number leads to its detail
export default function OrderLink({ order }: { order: { id: number; number: number } }) {
    return (
        <>
            orden{" "}
            <Link to={`/ordenes/${order.id}`} className="font-semibold text-accent underline">
                {order.number}
            </Link>
        </>
    )
}

import { Link } from "react-router"

export default function NotFound() {
    return (
        <div className="flex flex-col gap-3">
            <h1 className="text-3xl font-bold">Página no encontrada</h1>
            <Link to="/" className="text-accent underline">
                Ir a Inicio
            </Link>
        </div>
    )
}

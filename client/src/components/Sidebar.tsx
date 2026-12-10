import { Link, NavLink } from "react-router"

type Module = {
    label: string
    to?: string
    end?: boolean
}

// The modules without a route are not built yet
const modules: Module[] = [
    { label: "Inicio", to: "/", end: true },
    { label: "Aceros", to: "/aceros" },
    { label: "Catálogos", to: "/catalogos" },
    { label: "Órdenes", to: "/ordenes" },
    { label: "Producto terminado", to: "/producto-terminado" },
    { label: "Trazabilidad", to: "/trazabilidad" },
    { label: "Administración" }
]

export default function Sidebar() {
    return (
        <nav
            aria-label="Navegación principal"
            className="flex flex-col gap-6 bg-nav px-3.5 py-6 text-nav-text lg:sticky lg:top-0 lg:h-screen lg:w-57.5 lg:shrink-0 lg:overflow-y-auto"
        >
            <Link
                to="/"
                className="rounded-lg px-2.5 text-base leading-tight font-bold cursor-pointer text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
            >
                Órdenes de Producción
            </Link>
            <ul className="flex flex-col gap-1">
                {modules.map((module) => (
                    <li key={module.label}>
                        {module.to ? (
                            <NavLink
                                to={module.to}
                                end={module.end}
                                className={({ isActive }) =>
                                    `block rounded-lg px-3 py-2.5 text-sm ${
                                        isActive
                                            ? "bg-nav-active font-semibold text-white"
                                            : "font-medium hover:bg-nav-active"
                                    }`
                                }
                            >
                                {module.label}
                            </NavLink>
                        ) : (
                            <span
                                aria-disabled="true"
                                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-nav-text/60"
                            >
                                {module.label}
                                <span className="text-xs">Pronto</span>
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </nav>
    )
}

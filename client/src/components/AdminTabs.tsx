import { NavLink } from "react-router"

const tabs = [
    { label: "Usuarios", to: "/administracion/usuarios" },
    { label: "Roles", to: "/administracion/roles" },
    { label: "Bitácora", to: "/administracion/bitacora" }
]

const tabClass = "-mb-px flex h-11 items-center border-b-2 px-3.5 text-sm"

export default function AdminTabs() {
    return (
        <nav aria-label="Administración" className="flex flex-wrap gap-1 border-b border-line">
            {tabs.map(({ label, to }) => (
                <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                        `${tabClass} ${
                            isActive
                                ? "border-accent font-semibold text-accent"
                                : "border-transparent font-medium"
                        }`
                    }
                >
                    {label}
                </NavLink>
            ))}
        </nav>
    )
}

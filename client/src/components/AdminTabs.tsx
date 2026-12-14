import { NavLink } from "react-router"

// The one without an address is not built yet
const tabs = [
    { label: "Usuarios", to: "/administracion/usuarios" },
    { label: "Roles", to: "/administracion/roles" },
    { label: "Bitácora" }
]

const tabClass = "-mb-px flex h-11 items-center border-b-2 px-3.5 text-sm"

export default function AdminTabs() {
    return (
        <nav aria-label="Administración" className="flex flex-wrap gap-1 border-b border-line">
            {tabs.map(({ label, to }) =>
                to ? (
                    <NavLink
                        key={label}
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
                ) : (
                    <span
                        key={label}
                        aria-disabled="true"
                        className={`${tabClass} gap-2 border-transparent font-medium text-ink-soft`}
                    >
                        {label} <span className="text-xs">Pronto</span>
                    </span>
                )
            )}
        </nav>
    )
}

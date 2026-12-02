import { NavLink } from "react-router"
import { catalogTabs as tabs } from "../utils/catalogTabs"

export default function CatalogTabs() {
    return (
        <nav aria-label="Catálogos" className="flex flex-wrap gap-1 border-b border-line">
            {tabs.map((tab) => (
                <NavLink
                    key={tab.label}
                    to={tab.to}
                    className={({ isActive }) =>
                        `-mb-px flex h-11 items-center border-b-2 px-3.5 text-sm ${
                            isActive
                                ? "border-accent font-semibold text-accent"
                                : "border-transparent font-medium"
                        }`
                    }
                >
                    {tab.label}
                </NavLink>
            ))}
        </nav>
    )
}

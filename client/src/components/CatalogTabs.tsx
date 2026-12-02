import { NavLink } from "react-router"
import { catalogTabs as tabs } from "../utils/catalogTabs"

export default function CatalogTabs() {
    return (
        <nav aria-label="Catálogos" className="flex flex-wrap gap-1 border-b border-line">
            {tabs.map((tab) =>
                tab.to ? (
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
                ) : (
                    <span
                        key={tab.label}
                        aria-disabled="true"
                        className="flex h-11 items-center gap-2 px-3.5 text-sm font-medium text-ink-soft"
                    >
                        {tab.label}
                        <span className="text-xs">Pronto</span>
                    </span>
                )
            )}
        </nav>
    )
}

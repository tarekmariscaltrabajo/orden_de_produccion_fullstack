import { NavLink, Outlet, useLocation, useNavigation } from "react-router"
import { tabOf, type Tab } from "../utils/tabs"

// The tabs of a section and the screen of the one that is open. The tabs stay put while the user
// moves between them: only what is below dims while the next one loads. Opening a screen inside
// the same tab, like a press, does not dim it
export default function TabbedContent({ label, tabs }: { label: string; tabs: Tab[] }) {
    const navigation = useNavigation()
    const location = useLocation()
    const nextTab = navigation.state === "loading" && tabOf(tabs, navigation.location.pathname)
    const isChangingTab = Boolean(nextTab) && nextTab !== tabOf(tabs, location.pathname)

    return (
        <>
            <nav aria-label={label} className="flex flex-wrap gap-1 border-b border-line">
                {tabs.map((tab) => (
                    <NavLink
                        key={tab.to}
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
            <div
                aria-busy={isChangingTab}
                className={isChangingTab ? "opacity-50 transition-opacity" : "transition-opacity"}
            >
                <Outlet />
            </div>
        </>
    )
}

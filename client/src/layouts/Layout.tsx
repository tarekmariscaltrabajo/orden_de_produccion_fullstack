import { Outlet, ScrollRestoration, useLocation, useNavigation, type Location } from "react-router"
import { isCatalogTab } from "../utils/catalogTabs"
import Sidebar from "../components/Sidebar"

// A new screen opens at the top, and Back returns to where the page was. The press modals
// have their own address but open over the cards: they share the cards' place, so opening,
// closing or saving one leaves the cards where they were
const scrollKey = (location: Location) =>
    location.pathname.startsWith("/catalogos/prensas") ? "/catalogos/prensas" : location.key

export default function Layout() {
    const navigation = useNavigation()
    const location = useLocation()
    // Only a change of screen dims the page. A search or a filter on the same screen
    // dims just what it reloads, inside that screen. Moving between catalog tabs dims
    // only the catalog: the catalogs layout keeps the title and the tabs as they are
    const isChangingScreen =
        navigation.state === "loading" &&
        navigation.location.pathname !== location.pathname &&
        !(isCatalogTab(location.pathname) && isCatalogTab(navigation.location.pathname))

    return (
        // From lg (1024px) up the sidebar sits on the left and stays put while the page scrolls.
        // Below that it goes on top and scrolls away, so it does not cover a phone screen.
        <div className="flex min-h-screen flex-col lg:flex-row">
            <Sidebar />
            <main
                aria-busy={isChangingScreen}
                className={`min-w-0 flex-1 px-10 py-8 ${isChangingScreen ? "opacity-50" : ""}`}
            >
                <Outlet />
            </main>
            <ScrollRestoration getKey={scrollKey} />
        </div>
    )
}

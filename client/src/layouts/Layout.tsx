import { Outlet, useNavigation } from "react-router"
import Sidebar from "../components/Sidebar"

export default function Layout() {
    const navigation = useNavigation()
    const isLoading = navigation.state === "loading"

    return (
        // From lg (1024px) up the sidebar sits on the left and stays put while the page scrolls.
        // Below that it goes on top and scrolls away, so it does not cover a phone screen.
        <div className="flex min-h-screen flex-col lg:flex-row">
            <Sidebar />
            <main
                aria-busy={isLoading}
                className={`min-w-0 flex-1 px-10 py-8 ${isLoading ? "opacity-50" : ""}`}
            >
                <Outlet />
            </main>
        </div>
    )
}

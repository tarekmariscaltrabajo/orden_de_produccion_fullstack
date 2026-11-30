import { Outlet, useNavigation } from "react-router"
import Sidebar from "../components/Sidebar"

export default function Layout() {
    const navigation = useNavigation()
    const isLoading = navigation.state === "loading"

    return (
        <div className="flex min-h-screen flex-wrap">
            <Sidebar />
            <main
                aria-busy={isLoading}
                className={`min-w-0 flex-[999_1_560px] px-10 py-8 ${isLoading ? "opacity-50" : ""}`}
            >
                <Outlet />
            </main>
        </div>
    )
}

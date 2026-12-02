import { Outlet, useLocation, useNavigation } from "react-router"
import CatalogTabs from "../components/CatalogTabs"
import { isCatalogTab } from "../utils/catalogTabs"

// The title and the tabs stay put while the user moves between catalogs:
// only the catalog below them dims while the next one loads
export default function CatalogLayout() {
    const navigation = useNavigation()
    const location = useLocation()
    const isChangingTab =
        navigation.state === "loading" &&
        navigation.location.pathname !== location.pathname &&
        isCatalogTab(navigation.location.pathname)

    return (
        <section className="flex flex-col gap-5">
            <h1 className="text-3xl font-bold">Catálogos</h1>
            <CatalogTabs />
            <div
                aria-busy={isChangingTab}
                className={isChangingTab ? "opacity-50 transition-opacity" : "transition-opacity"}
            >
                <Outlet />
            </div>
        </section>
    )
}

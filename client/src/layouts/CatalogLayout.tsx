import { Outlet, useLocation, useNavigation } from "react-router"
import CatalogTabs from "../components/CatalogTabs"
import { catalogTabOf } from "../utils/catalogTabs"

// The title and the tabs stay put while the user moves between catalogs:
// only the catalog below them dims while the next one loads. Inside one catalog,
// like opening a press, that catalog dims what changes itself
export default function CatalogLayout() {
    const navigation = useNavigation()
    const location = useLocation()
    const nextTab = navigation.state === "loading" && catalogTabOf(navigation.location.pathname)
    const isChangingTab = Boolean(nextTab) && nextTab !== catalogTabOf(location.pathname)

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

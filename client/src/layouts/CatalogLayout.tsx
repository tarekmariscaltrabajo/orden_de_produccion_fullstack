import TabbedContent from "../components/TabbedContent"
import { catalogTabs } from "../utils/tabs"

export default function CatalogLayout() {
    return (
        <section className="flex flex-col gap-5">
            <h1 className="text-3xl font-bold">Catálogos</h1>
            <TabbedContent label="Catálogos" tabs={catalogTabs} />
        </section>
    )
}

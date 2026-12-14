import TabbedContent from "../components/TabbedContent"
import { adminTabs } from "../utils/tabs"

export default function AdminLayout() {
    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
                <h1 className="text-3xl font-bold">Administración</h1>
                <p className="text-sm text-ink-soft">
                    Quién entra a la app, qué puede hacer y qué cambió
                </p>
            </div>
            <TabbedContent label="Administración" tabs={adminTabs} />
        </section>
    )
}

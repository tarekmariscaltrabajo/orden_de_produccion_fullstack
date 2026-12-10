import { Link, useActionData, useLoaderData } from "react-router"
import type { editSupplierAction } from "../actions/supplierActions"
import SupplierForm from "../components/SupplierForm"
import type { editSupplierLoader } from "../loaders/supplierLoaders"

export default function EditSupplier() {
    const supplier = useLoaderData<typeof editSupplierLoader>()
    const actionData = useActionData<typeof editSupplierAction>()

    return (
        <section className="flex max-w-xl flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-soft">
                    <Link to="/catalogos/proveedores" className="underline">
                        Catálogos
                    </Link>{" "}
                    › Editar proveedor
                </p>
                <h1 title={supplier.name} className="truncate text-3xl font-bold">
                    {supplier.name}
                </h1>
            </div>

            <div className="rounded-xl border border-line bg-white p-5">
                <SupplierForm
                    supplier={supplier}
                    errors={actionData?.errors}
                    submitLabel="Guardar cambios"
                    cancelTo="/catalogos/proveedores"
                />
            </div>

            <p className="text-sm text-ink-soft">
                Un proveedor no se borra. Si ya no vende, quita la marca de Activo: deja de aparecer
                al registrar rollos, pero sus rollos lo conservan. El nombre se puede corregir
                aunque tenga rollos.
            </p>
        </section>
    )
}

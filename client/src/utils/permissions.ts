import type { Permission } from "../types/user"

// What each permission lets a role do, in the plant's words and in the order of the table
export const permissionLabels: { key: Permission; label: string; note?: string }[] = [
    { key: "capture_hours", label: "Capturar y corregir horas" },
    { key: "manage_orders", label: "Crear y cerrar órdenes" },
    { key: "manage_coils", label: "Registrar y editar rollos" },
    { key: "record_exits", label: "Registrar salidas de producto terminado" },
    { key: "authorize_material", label: "Autorizar un rollo de otro material" },
    {
        key: "deactivate",
        label: "Dar de baja una orden o un rollo",
        note: "Y reactivar un rollo"
    },
    { key: "adjust_stock", label: "Ajustar existencia" },
    { key: "manage_catalogs", label: "Agregar y editar catálogos" }
]

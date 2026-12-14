import { Link } from "react-router"
import type { Change, ChangeEntity } from "../../types/change"
import { hourLabel } from "../../utils/shift"

// How each record is named in a sentence, and the screen where it is
const records: Record<ChangeEntity, { noun: string; path: (id: number) => string }> = {
    order: { noun: "la orden", path: (id) => `/ordenes/${id}` },
    coil: { noun: "el rollo", path: (id) => `/aceros/rollos/${id}` },
    finished_product: {
        noun: "la existencia de",
        path: (id) => `/producto-terminado/${id}`
    },
    material: { noun: "el material", path: (id) => `/catalogos/materiales/${id}/editar` },
    supplier: { noun: "el proveedor", path: (id) => `/catalogos/proveedores/${id}/editar` },
    part_number: {
        noun: "el número de parte",
        path: (id) => `/catalogos/numeros-de-parte/${id}/editar`
    },
    die: { noun: "el troquel", path: (id) => `/catalogos/troqueles/${id}/editar` },
    press: { noun: "la prensa", path: (id) => `/catalogos/prensas/${id}/editar` },
    user: { noun: "el usuario", path: (id) => `/administracion/usuarios/${id}/editar` },
    role: { noun: "el rol", path: (id) => `/administracion/roles/${id}` }
}

// How a new record is said: a coil is registered, and a catalog gets one more
const createdVerbs: Partial<Record<ChangeEntity, string>> = {
    order: "Creó",
    coil: "Registró",
    user: "Creó",
    role: "Creó"
}

// What somebody did, up to the record's name
function sentence({ entity, action, detail }: Change) {
    const { noun } = records[entity]
    const hour = detail?.hour === undefined ? "una hora" : `la hora ${hourLabel(detail.hour)}`

    switch (action) {
        case "created":
            return `${createdVerbs[entity] ?? "Agregó"} ${noun}`
        case "edited":
            return `Editó ${noun}`
        case "deactivated":
            return `Dio de baja ${noun}`
        case "reactivated":
            return `Reactivó ${noun}`
        case "closed":
            return `Cerró ${noun}`
        case "material_authorized":
            return `Autorizó un rollo de otro material en ${noun}`
        case "hour_captured":
            return `Capturó ${hour} de ${noun}`
        case "hour_corrected":
            return `Corrigió ${hour} de ${noun}`
        case "hour_deleted":
            return `Borró ${hour} de ${noun}`
        case "exit":
            return "Registró una salida de"
        case "adjustment":
            return `Ajustó ${noun}`
        case "secret_reset":
            return "Dio un PIN o contraseña temporal a"
        case "secret_changed":
            return "Cambió su PIN o contraseña"
    }
}

// What somebody did, with a link to the record
export default function ChangeSentence({ change }: { change: Change }) {
    // It is always their own: the name is already at the left
    if (change.action === "secret_changed") return sentence(change)
    return (
        <>
            {sentence(change)}{" "}
            <Link
                to={records[change.entity].path(change.entityId)}
                className="text-accent underline"
            >
                {change.label}
            </Link>
        </>
    )
}

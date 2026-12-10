import type { LoaderFunctionArgs } from "react-router"
import { getCoilDetail, getCoils } from "../services/CoilService"
import { getAllMaterials } from "../services/MaterialService"
import { COIL_STATUSES, type CoilStatus } from "../types/coil"
import { idFrom, pageFrom, pageSizeFrom, redirectPastLastPage } from "../utils/address"
import { coilSortColumns, readSort } from "../utils/sort"

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

// Reads the filters from the address. A value the API would reject is left out instead,
// so a hand-edited address shows the list rather than an error
function readFilters(url: URL) {
    const params = url.searchParams
    const status = params.get("estado") ?? ""
    const materialId = Number(params.get("material"))
    let registeredFrom = params.get("desde") ?? ""
    let registeredTo = params.get("hasta") ?? ""
    if (!isDay(registeredFrom)) registeredFrom = ""
    if (!isDay(registeredTo)) registeredTo = ""
    if (registeredFrom && registeredTo && registeredFrom > registeredTo) {
        ;[registeredFrom, registeredTo] = [registeredTo, registeredFrom]
    }

    return {
        page: pageFrom(url),
        limit: pageSizeFrom(url),
        status: (COIL_STATUSES as readonly string[]).includes(status)
            ? (status as CoilStatus)
            : undefined,
        materialId: Number.isInteger(materialId) && materialId > 0 ? materialId : undefined,
        search: (params.get("buscar") ?? "").trim().slice(0, 50),
        registeredFrom,
        registeredTo,
        sort: readSort(url, coilSortColumns)
    }
}

export async function coilsLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const filters = readFilters(url)
    // Inactive materials too: old coils still use them
    const [coils, materials] = await Promise.all([
        getCoils(filters),
        getAllMaterials({ includeInactive: true })
    ])
    redirectPastLastPage(url, coils.meta)
    return { coils, materials, filters }
}

export async function newCoilLoader() {
    return { materials: await getAllMaterials({ includeInactive: false }) }
}

export async function coilLoader({ params }: LoaderFunctionArgs) {
    return getCoilDetail(idFrom(params.id))
}

// The coil with its orders: those that used it lock part of what can change
export async function editCoilLoader({ params }: LoaderFunctionArgs) {
    const [coil, materials] = await Promise.all([
        getCoilDetail(idFrom(params.id)),
        getAllMaterials({ includeInactive: false })
    ])
    // A coil keeps its material even after that material is deactivated
    if (!materials.some((material) => material.id === coil.materialId)) {
        materials.unshift({ ...coil.material, die: null })
    }
    return { coil, materials }
}

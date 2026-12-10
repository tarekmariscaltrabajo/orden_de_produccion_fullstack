import type { LoaderFunctionArgs } from "react-router"
import { getCoilDetail, getCoils } from "../services/CoilService"
import { getAllMaterials } from "../services/MaterialService"
import { getAllSuppliers, getLastSupplier } from "../services/SupplierService"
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
    const supplierId = Number(params.get("proveedor"))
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
        supplierId: Number.isInteger(supplierId) && supplierId > 0 ? supplierId : undefined,
        search: (params.get("buscar") ?? "").trim().slice(0, 50),
        registeredFrom,
        registeredTo,
        sort: readSort(url, coilSortColumns)
    }
}

export async function coilsLoader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url)
    const filters = readFilters(url)
    // Inactive materials and suppliers too: old coils still use them
    const [coils, materials, suppliers] = await Promise.all([
        getCoils(filters),
        getAllMaterials({ includeInactive: true }),
        getAllSuppliers({ includeInactive: true })
    ])
    redirectPastLastPage(url, coils.meta)
    return { coils, materials, suppliers, filters }
}

export async function newCoilLoader() {
    const [materials, suppliers] = await Promise.all([
        getAllMaterials({ includeInactive: false }),
        getAllSuppliers({ includeInactive: false })
    ])
    return { materials, suppliers }
}

export async function coilLoader({ params }: LoaderFunctionArgs) {
    return getCoilDetail(idFrom(params.id))
}

// The coil with its orders: those that used it lock part of what can change
export async function editCoilLoader({ params }: LoaderFunctionArgs) {
    const [coil, materials, suppliers] = await Promise.all([
        getCoilDetail(idFrom(params.id)),
        getAllMaterials({ includeInactive: false }),
        getAllSuppliers({ includeInactive: false })
    ])
    // A coil keeps its material even after that material is deactivated
    if (!materials.some((material) => material.id === coil.materialId)) {
        materials.unshift({ ...coil.material, die: null })
    }
    // And its supplier, the same
    if (coil.supplier && !suppliers.some((supplier) => supplier.id === coil.supplier!.id)) {
        suppliers.unshift({ ...coil.supplier, notes: null })
    }
    return { coil, materials, suppliers }
}

// The supplier to propose for a new coil of the material picked: that of its last coil. Never
// throws: it answers a fetcher, and an error would replace the whole form
export async function lastSupplierLoader({ request }: LoaderFunctionArgs) {
    const value = new URL(request.url).searchParams.get("material") ?? ""
    const materialId = /^\d{1,9}$/.test(value) ? Number(value) : 0
    if (!materialId) return { materialId: value, supplier: null }
    try {
        return { materialId: value, supplier: await getLastSupplier(materialId) }
    } catch {
        return { materialId: value, supplier: null }
    }
}

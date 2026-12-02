export type CatalogTab = {
    label: string
    to?: string
}

// The catalogs without a route are not built yet
export const catalogTabs: CatalogTab[] = [
    { label: "Materiales", to: "/catalogos/materiales" },
    { label: "Números de parte", to: "/catalogos/numeros-de-parte" },
    { label: "Troqueles", to: "/catalogos/troqueles" },
    { label: "Prensas" },
    { label: "Turnos" }
]

// The catalogs that already have a screen, under the same title and tabs
export function isCatalogTab(pathname: string) {
    return catalogTabs.some((tab) => tab.to === pathname)
}

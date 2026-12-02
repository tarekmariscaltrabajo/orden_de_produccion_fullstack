export type CatalogTab = {
    label: string
    to?: string
    // Its screen also opens modals over itself, each under its own address
    hasDialogs?: boolean
}

// The catalogs without a route are not built yet
export const catalogTabs: CatalogTab[] = [
    { label: "Materiales", to: "/catalogos/materiales" },
    { label: "Números de parte", to: "/catalogos/numeros-de-parte" },
    { label: "Troqueles", to: "/catalogos/troqueles" },
    { label: "Prensas", to: "/catalogos/prensas", hasDialogs: true },
    { label: "Turnos" }
]

// The catalog tab a screen belongs to, if it is one of them: its own address, or a modal
// under it. The edit screens of the other catalogs are not tabs
export function catalogTabOf(pathname: string) {
    return catalogTabs.find(
        (tab) =>
            tab.to !== undefined &&
            (tab.to === pathname || (tab.hasDialogs && pathname.startsWith(`${tab.to}/`)))
    )
}

export function isCatalogTab(pathname: string) {
    return catalogTabOf(pathname) !== undefined
}

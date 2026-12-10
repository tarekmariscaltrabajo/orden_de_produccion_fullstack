export type CatalogTab = {
    label: string
    to: string
    // Its screen also opens modals over itself, each under its own address
    hasDialogs?: boolean
}

// The shifts are not a catalog: an order will take shift 1 or 2, fixed in the code
export const catalogTabs: CatalogTab[] = [
    { label: "Materiales", to: "/catalogos/materiales" },
    { label: "Proveedores", to: "/catalogos/proveedores" },
    { label: "Números de parte", to: "/catalogos/numeros-de-parte" },
    { label: "Troqueles", to: "/catalogos/troqueles" },
    { label: "Prensas", to: "/catalogos/prensas", hasDialogs: true }
]

// The catalog tab a screen belongs to, if it is one of them: its own address, or a modal
// under it. The edit screens of the other catalogs are not tabs
export function catalogTabOf(pathname: string) {
    return catalogTabs.find(
        (tab) => tab.to === pathname || (tab.hasDialogs && pathname.startsWith(`${tab.to}/`))
    )
}

export function isCatalogTab(pathname: string) {
    return catalogTabOf(pathname) !== undefined
}

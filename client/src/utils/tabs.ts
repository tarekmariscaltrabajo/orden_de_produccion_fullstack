export type Tab = {
    label: string
    to: string
    // Its screen also keeps others under its own address, like the modals of the presses, or a
    // role open under the table
    hasScreensInside?: boolean
}

// The shifts are not a catalog: an order will take shift 1 or 2, fixed in the code
export const catalogTabs: Tab[] = [
    { label: "Materiales", to: "/catalogos/materiales" },
    { label: "Proveedores", to: "/catalogos/proveedores" },
    { label: "Números de parte", to: "/catalogos/numeros-de-parte" },
    { label: "Troqueles", to: "/catalogos/troqueles" },
    { label: "Prensas", to: "/catalogos/prensas", hasScreensInside: true }
]

export const adminTabs: Tab[] = [
    { label: "Usuarios", to: "/administracion/usuarios" },
    { label: "Roles", to: "/administracion/roles", hasScreensInside: true },
    { label: "Bitácora", to: "/administracion/bitacora" }
]

// The tab a screen belongs to, if it is one of them: its own address, or a screen inside it.
// The edit screens with their own title, like the one of a material, are not tabs
export function tabOf(tabs: Tab[], pathname: string) {
    return tabs.find(
        (tab) => tab.to === pathname || (tab.hasScreensInside && pathname.startsWith(`${tab.to}/`))
    )
}

// The screens that share a title. The address of the menu counts too: it goes on to the first tab
const sections: ((pathname: string) => boolean)[] = [
    (pathname) => pathname === "/catalogos" || Boolean(tabOf(catalogTabs, pathname)),
    (pathname) => pathname === "/administracion" || Boolean(tabOf(adminTabs, pathname)),
    (pathname) => pathname === "/trazabilidad" || pathname.startsWith("/trazabilidad/")
]

// Whether going from one screen to the other keeps the title, and the tabs or the search under it
export function keepsTitle(from: string, to: string) {
    return sections.some((has) => has(from) && has(to))
}

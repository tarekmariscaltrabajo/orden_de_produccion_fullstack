import { createBrowserRouter, Navigate, redirect } from "react-router"
import Layout from "./layouts/Layout"
import CatalogLayout from "./layouts/CatalogLayout"
import Home from "./views/Home"
import { homeLoader } from "./loaders/homeLoader"
import PressDisplay from "./views/PressDisplay"
import { pressDisplayLoader } from "./loaders/displayLoader"
import NotFound from "./views/NotFound"
import Materials from "./views/Materials"
import EditMaterial from "./views/EditMaterial"
import RouteError, { type ScreenHandle } from "./components/RouteError"
import SignOutError from "./components/session/SignOutError"
import Loading from "./components/Loading"
import { editMaterialLoader, materialsLoader } from "./loaders/materialLoaders"
import { editMaterialAction, newMaterialAction } from "./actions/materialActions"
import Suppliers from "./views/Suppliers"
import EditSupplier from "./views/EditSupplier"
import { editSupplierLoader, suppliersLoader } from "./loaders/supplierLoaders"
import { editSupplierAction, newSupplierAction } from "./actions/supplierActions"
import TraceabilityLayout from "./layouts/TraceabilityLayout"
import TraceSearch from "./views/TraceSearch"
import OrderTrace from "./views/OrderTrace"
import CoilTrace from "./views/CoilTrace"
import PartNumberTrace from "./views/PartNumberTrace"
import InvoiceTrace from "./views/InvoiceTrace"
import {
    coilTraceLoader,
    invoiceTraceLoader,
    orderTraceLoader,
    partNumberTraceLoader,
    traceSearchLoader,
    traceSuggestLoader
} from "./loaders/traceabilityLoaders"
import Coils from "./views/Coils"
import NewCoil from "./views/NewCoil"
import CoilDetail from "./views/CoilDetail"
import EditCoil from "./views/EditCoil"
import {
    coilLoader,
    coilsLoader,
    editCoilLoader,
    lastSupplierLoader,
    newCoilLoader
} from "./loaders/coilLoaders"
import { coilStatusAction, editCoilAction, newCoilAction } from "./actions/coilActions"
import PartNumbers from "./views/PartNumbers"
import EditPartNumber from "./views/EditPartNumber"
import { editPartNumberLoader, partNumbersLoader } from "./loaders/partNumberLoaders"
import { editPartNumberAction, newPartNumberAction } from "./actions/partNumberActions"
import Dies from "./views/Dies"
import EditDie from "./views/EditDie"
import { diesLoader, editDieLoader } from "./loaders/dieLoaders"
import { editDieAction, newDieAction } from "./actions/dieActions"
import Presses from "./views/Presses"
import NewPressDialog from "./views/NewPressDialog"
import EditPressDialog from "./views/EditPressDialog"
import EditPressDialogError from "./views/EditPressDialogError"
import { editPressLoader, pressesLoader } from "./loaders/pressLoaders"
import { editPressAction, newPressAction } from "./actions/pressActions"
import LoadingPreview from "./views/LoadingPreview"
import NewOrder from "./views/NewOrder"
import Orders from "./views/Orders"
import OrderDetail from "./views/OrderDetail"
import ToOrder from "./components/ToOrder"
import FinishedProducts from "./views/FinishedProducts"
import FinishedProductDetail from "./views/FinishedProductDetail"
import { finishedProductLoader, finishedProductsLoader } from "./loaders/finishedProductLoaders"
import { movementAction } from "./actions/finishedProductActions"
import {
    coilForOrderLoader,
    orderNumberLoader,
    coilOptionsLoader,
    newOrderLoader,
    orderLoader,
    orderPreviewLoader,
    ordersLoader
} from "./loaders/orderLoaders"
import SignIn from "./views/SignIn"
import ChooseSecret from "./views/ChooseSecret"
import {
    chooseSecretLoader,
    layoutLoader,
    signInLoader,
    signOutLoader
} from "./loaders/authLoaders"
import { chooseSecretAction, signInAction, signOutAction } from "./actions/authActions"
import AdminLayout from "./layouts/AdminLayout"
import Users from "./views/Users"
import EditUser from "./views/EditUser"
import { editUserLoader, usersLoader } from "./loaders/userLoaders"
import { editUserAction, newUserAction } from "./actions/userActions"
import Roles from "./views/Roles"
import ChangeLog from "./views/ChangeLog"
import NewRole from "./views/NewRole"
import EditRole from "./views/EditRole"
import { editRoleLoader, rolesLoader } from "./loaders/roleLoaders"
import { changeLogLoader } from "./loaders/changeLogLoader"
import { editRoleAction, newRoleAction } from "./actions/roleActions"
import { deactivateOrderAction, newOrderAction } from "./actions/orderActions"
import { orderHourAction } from "./actions/orderHourActions"
import { closeOrderAction } from "./actions/orderCloseActions"

export const router = createBrowserRouter([
    // Only while developing, left out of the build: /dev/cargando shows the loading screen held
    // still, and /dev/cargando?lento with the slow notice. It sits apart from the layout because
    // the loading screen brings its own menu
    ...(import.meta.env.DEV ? [{ path: "dev/cargando", element: <LoadingPreview /> }] : []),
    // Before the app, without its menu
    {
        path: "entrar",
        element: <SignIn />,
        loader: signInLoader,
        action: signInAction,
        hydrateFallbackElement: <></>,
        errorElement: <RouteError />
    },
    {
        path: "entrar/elegir",
        element: <ChooseSecret />,
        loader: chooseSecretLoader,
        action: chooseSecretAction,
        hydrateFallbackElement: <></>,
        errorElement: <RouteError />
    },
    // The big screen that hangs by each press, with the screens' key instead of a session:
    // /pantalla/prensa/4?clave=... Its loader never throws
    {
        path: "pantalla/prensa/:number",
        element: <PressDisplay />,
        loader: pressDisplayLoader,
        hydrateFallbackElement: <div className="fixed inset-0 bg-[#0e1216]" />
    },
    // Signs out, from the menu. Opened by hand, it signs nobody out. If it fails, trying again
    // signs out again
    {
        path: "salir",
        action: signOutAction,
        loader: signOutLoader,
        hydrateFallbackElement: <></>,
        errorElement: <SignOutError />
    },
    // Data for the new order form while it is filled in: the order that has the number typed, the
    // coils to suggest, the coil a folio names, and the order as the server would save it. No
    // screen of their own: opened by hand, they go to the form. Their loaders never throw
    { path: "ordenes/nueva/numero", loader: orderNumberLoader, element: <ToOrder /> },
    { path: "ordenes/nueva/rollos", loader: coilOptionsLoader, element: <ToOrder /> },
    { path: "ordenes/nueva/rollo", loader: coilForOrderLoader, element: <ToOrder /> },
    { path: "ordenes/nueva/calculo", loader: orderPreviewLoader, element: <ToOrder /> },
    // The supplier to propose for a new coil of a material. No screen of its own: opened by
    // hand, it goes to the form. Its loader never throws
    {
        path: "aceros/rollos/nuevo/proveedor",
        loader: lastSupplierLoader,
        element: <Navigate to="/aceros/rollos/nuevo" replace />
    },
    // The suggestions of the traceability search while it is typed. No screen of its own:
    // opened by hand, it goes to the search. Its loader never throws
    {
        path: "trazabilidad/sugerencias",
        loader: traceSuggestLoader,
        element: <Navigate to="/trazabilidad" replace />
    },
    // Captures, corrects or takes out an hour of an order, from the dialog of its detail. Opened by
    // hand, it goes to the order
    { path: "ordenes/:id/horas", action: orderHourAction, element: <ToOrder /> },
    // Closes the order, from the dialog of its detail. Opened by hand, it goes to the order
    { path: "ordenes/:id/cerrar", action: closeOrderAction, element: <ToOrder /> },
    // Records an exit or an adjustment of finished product, from its dialogs. Opened by hand, it
    // goes to the list
    {
        path: "producto-terminado/movimientos",
        action: movementAction,
        element: <Navigate to="/producto-terminado" replace />
    },
    {
        // The id is how a screen asks what the person who is in can do (useCan)
        id: "app",
        path: "/",
        element: <Layout />,
        loader: layoutLoader,
        // On every change of screen, so what an administrator changes in a role shows without
        // reloading the page
        shouldRevalidate: () => true,
        hydrateFallbackElement: <Loading />,
        errorElement: <RouteError />,
        children: [
            { index: true, loader: homeLoader, element: <Home /> },
            { path: "aceros", loader: () => redirect("/aceros/rollos") },
            {
                path: "aceros/rollos",
                element: <Coils />,
                loader: coilsLoader,
                errorElement: <RouteError />,
                handle: { screen: "Rollos de acero" } satisfies ScreenHandle
            },
            {
                path: "aceros/rollos/nuevo",
                element: <NewCoil />,
                loader: newCoilLoader,
                action: newCoilAction,
                errorElement: <RouteError />,
                handle: { needs: "manage_coils", screen: "Registrar rollo" } satisfies ScreenHandle
            },
            {
                path: "aceros/rollos/:id",
                element: <CoilDetail />,
                loader: coilLoader,
                action: coilStatusAction,
                errorElement: <RouteError />,
                handle: {
                    screen: "el rollo",
                    list: { to: "/aceros/rollos", label: "Rollos" }
                } satisfies ScreenHandle
            },
            {
                path: "aceros/rollos/:id/editar",
                element: <EditCoil />,
                loader: editCoilLoader,
                action: editCoilAction,
                errorElement: <RouteError />,
                handle: {
                    needs: "manage_coils",
                    screen: "Editar rollo",
                    list: { to: "/aceros/rollos", label: "Rollos" }
                } satisfies ScreenHandle
            },
            {
                path: "ordenes",
                element: <Orders />,
                loader: ordersLoader,
                errorElement: <RouteError />,
                handle: { screen: "Órdenes" } satisfies ScreenHandle
            },
            {
                path: "ordenes/nueva",
                element: <NewOrder />,
                loader: newOrderLoader,
                action: newOrderAction,
                errorElement: <RouteError />,
                handle: { needs: "manage_orders", screen: "Nueva orden" } satisfies ScreenHandle
            },
            {
                path: "ordenes/:id",
                element: <OrderDetail />,
                loader: orderLoader,
                action: deactivateOrderAction,
                errorElement: <RouteError />,
                handle: {
                    screen: "la orden",
                    list: { to: "/ordenes", label: "Órdenes" }
                } satisfies ScreenHandle
            },
            {
                path: "producto-terminado",
                element: <FinishedProducts />,
                loader: finishedProductsLoader,
                errorElement: <RouteError />,
                handle: { screen: "Producto terminado" } satisfies ScreenHandle
            },
            {
                path: "producto-terminado/:id",
                element: <FinishedProductDetail />,
                loader: finishedProductLoader,
                errorElement: <RouteError />,
                handle: {
                    screen: "el número de parte",
                    list: { to: "/producto-terminado", label: "Producto terminado" }
                } satisfies ScreenHandle
            },
            // The search stays on top while the chains below it change
            {
                path: "trazabilidad",
                element: <TraceabilityLayout />,
                children: [
                    {
                        index: true,
                        element: <TraceSearch />,
                        loader: traceSearchLoader,
                        errorElement: <RouteError />,
                        handle: { screen: "Trazabilidad" } satisfies ScreenHandle
                    },
                    {
                        path: "ordenes/:id",
                        element: <OrderTrace />,
                        loader: orderTraceLoader,
                        errorElement: <RouteError />,
                        handle: {
                            screen: "la cadena de la orden",
                            list: { to: "/trazabilidad", label: "Trazabilidad" }
                        } satisfies ScreenHandle
                    },
                    {
                        path: "rollos/:id",
                        element: <CoilTrace />,
                        loader: coilTraceLoader,
                        errorElement: <RouteError />,
                        handle: {
                            screen: "la cadena del rollo",
                            list: { to: "/trazabilidad", label: "Trazabilidad" }
                        } satisfies ScreenHandle
                    },
                    {
                        path: "numeros-de-parte/:id",
                        element: <PartNumberTrace />,
                        loader: partNumberTraceLoader,
                        errorElement: <RouteError />,
                        handle: {
                            screen: "los lotes del número de parte",
                            list: { to: "/trazabilidad", label: "Trazabilidad" }
                        } satisfies ScreenHandle
                    },
                    {
                        path: "facturas",
                        element: <InvoiceTrace />,
                        loader: invoiceTraceLoader,
                        errorElement: <RouteError />,
                        handle: {
                            screen: "la factura",
                            list: { to: "/trazabilidad", label: "Trazabilidad" }
                        } satisfies ScreenHandle
                    }
                ]
            },
            { path: "catalogos", loader: () => redirect("/catalogos/materiales") },
            // The catalog lists share their title and tabs, which stay put between them
            {
                element: <CatalogLayout />,
                children: [
                    {
                        path: "catalogos/materiales",
                        element: <Materials />,
                        loader: materialsLoader,
                        action: newMaterialAction,
                        errorElement: <RouteError />,
                        handle: { screen: "Catálogos" } satisfies ScreenHandle
                    },
                    {
                        path: "catalogos/proveedores",
                        element: <Suppliers />,
                        loader: suppliersLoader,
                        action: newSupplierAction,
                        errorElement: <RouteError />,
                        handle: { screen: "Catálogos" } satisfies ScreenHandle
                    },
                    {
                        path: "catalogos/numeros-de-parte",
                        element: <PartNumbers />,
                        loader: partNumbersLoader,
                        action: newPartNumberAction,
                        errorElement: <RouteError />,
                        handle: { screen: "Catálogos" } satisfies ScreenHandle
                    },
                    {
                        path: "catalogos/troqueles",
                        element: <Dies />,
                        loader: diesLoader,
                        action: newDieAction,
                        errorElement: <RouteError />,
                        handle: { screen: "Catálogos" } satisfies ScreenHandle
                    },
                    // A new press and the editing of one open in a modal over the cards
                    {
                        path: "catalogos/prensas",
                        element: <Presses />,
                        loader: pressesLoader,
                        errorElement: <RouteError />,
                        handle: { screen: "Catálogos" } satisfies ScreenHandle,
                        children: [
                            {
                                path: "nueva",
                                element: <NewPressDialog />,
                                action: newPressAction,
                                handle: {
                                    screen: "Nueva prensa",
                                    needs: "manage_catalogs"
                                } satisfies ScreenHandle
                            },
                            {
                                path: ":id/editar",
                                element: <EditPressDialog />,
                                loader: editPressLoader,
                                action: editPressAction,
                                errorElement: <EditPressDialogError />,
                                handle: {
                                    screen: "la prensa",
                                    needs: "manage_catalogs",
                                    list: { to: "/catalogos/prensas", label: "Prensas" }
                                } satisfies ScreenHandle
                            }
                        ]
                    }
                ]
            },
            {
                path: "catalogos/materiales/:id/editar",
                element: <EditMaterial />,
                loader: editMaterialLoader,
                action: editMaterialAction,
                errorElement: <RouteError />,
                handle: {
                    needs: "manage_catalogs",
                    screen: "Editar material",
                    list: { to: "/catalogos/materiales", label: "Materiales" }
                } satisfies ScreenHandle
            },
            {
                path: "catalogos/proveedores/:id/editar",
                element: <EditSupplier />,
                loader: editSupplierLoader,
                action: editSupplierAction,
                errorElement: <RouteError />,
                handle: {
                    needs: "manage_catalogs",
                    screen: "Editar proveedor",
                    list: { to: "/catalogos/proveedores", label: "Proveedores" }
                } satisfies ScreenHandle
            },
            {
                path: "catalogos/numeros-de-parte/:id/editar",
                element: <EditPartNumber />,
                loader: editPartNumberLoader,
                action: editPartNumberAction,
                errorElement: <RouteError />,
                handle: {
                    needs: "manage_catalogs",
                    screen: "Editar número de parte",
                    list: { to: "/catalogos/numeros-de-parte", label: "Números de parte" }
                } satisfies ScreenHandle
            },
            {
                path: "catalogos/troqueles/:id/editar",
                element: <EditDie />,
                loader: editDieLoader,
                action: editDieAction,
                errorElement: <RouteError />,
                handle: {
                    needs: "manage_catalogs",
                    screen: "Editar troquel",
                    list: { to: "/catalogos/troqueles", label: "Troqueles" }
                } satisfies ScreenHandle
            },
            { path: "administracion", loader: () => redirect("/administracion/usuarios") },
            {
                element: <AdminLayout />,
                children: [
                    {
                        path: "administracion/usuarios",
                        element: <Users />,
                        loader: usersLoader,
                        action: newUserAction,
                        errorElement: <RouteError />,
                        handle: { screen: "Usuarios" } satisfies ScreenHandle
                    },
                    // A role opens under the table, which stays
                    {
                        path: "administracion/roles",
                        element: <Roles />,
                        loader: rolesLoader,
                        errorElement: <RouteError />,
                        handle: { screen: "Roles" } satisfies ScreenHandle,
                        children: [
                            { path: "nuevo", element: <NewRole />, action: newRoleAction },
                            {
                                path: ":id",
                                element: <EditRole />,
                                loader: editRoleLoader,
                                action: editRoleAction,
                                errorElement: <RouteError />,
                                handle: {
                                    screen: "el rol",
                                    list: { to: "/administracion/roles", label: "Roles" }
                                } satisfies ScreenHandle
                            }
                        ]
                    },
                    {
                        path: "administracion/bitacora",
                        element: <ChangeLog />,
                        loader: changeLogLoader,
                        errorElement: <RouteError />,
                        handle: { screen: "Bitácora" } satisfies ScreenHandle
                    }
                ]
            },
            {
                path: "administracion/usuarios/:id/editar",
                element: <EditUser />,
                loader: editUserLoader,
                action: editUserAction,
                errorElement: <RouteError />,
                handle: {
                    screen: "Editar usuario",
                    list: { to: "/administracion/usuarios", label: "Usuarios" }
                } satisfies ScreenHandle
            },
            { path: "*", element: <NotFound /> }
        ]
    }
])

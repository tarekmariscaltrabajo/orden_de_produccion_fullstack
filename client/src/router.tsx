import { createBrowserRouter, redirect } from "react-router"
import Layout from "./layouts/Layout"
import Home from "./views/Home"
import NotFound from "./views/NotFound"
import Materials from "./views/Materials"
import EditMaterial from "./views/EditMaterial"
import RouteError, { type ScreenHandle } from "./components/RouteError"
import Loading from "./components/Loading"
import { editMaterialLoader, materialsLoader } from "./loaders/materialLoaders"
import { editMaterialAction, newMaterialAction } from "./actions/materialActions"

export const router = createBrowserRouter([
    {
        path: "/",
        element: <Layout />,
        hydrateFallbackElement: <Loading />,
        errorElement: <RouteError />,
        children: [
            { index: true, element: <Home /> },
            { path: "catalogos", loader: () => redirect("/catalogos/materiales") },
            {
                path: "catalogos/materiales",
                element: <Materials />,
                loader: materialsLoader,
                action: newMaterialAction,
                errorElement: <RouteError />,
                handle: { screen: "Catálogos" } satisfies ScreenHandle
            },
            {
                path: "catalogos/materiales/:id/editar",
                element: <EditMaterial />,
                loader: editMaterialLoader,
                action: editMaterialAction,
                errorElement: <RouteError />,
                handle: { screen: "Editar material" } satisfies ScreenHandle
            },
            { path: "*", element: <NotFound /> }
        ]
    }
])

import { createBrowserRouter } from "react-router"
import Layout from "./layouts/Layout"
import Home from "./views/Home"
import NotFound from "./views/NotFound"
import RouteError from "./components/RouteError"
import Loading from "./components/Loading"

export const router = createBrowserRouter([
    {
        path: "/",
        element: <Layout />,
        hydrateFallbackElement: <Loading />,
        errorElement: <RouteError />,
        children: [
            { index: true, element: <Home /> },
            { path: "*", element: <NotFound /> }
        ]
    }
])

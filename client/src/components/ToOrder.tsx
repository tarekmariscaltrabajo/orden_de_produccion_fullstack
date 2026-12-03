import { Navigate, useParams } from "react-router"

// For an address that only answers forms, like ordenes/12/horas or ordenes/12/cerrar: opened by hand, it goes to its
// order, or to the new order form for the ones under ordenes/nueva
export default function ToOrder() {
    const { id } = useParams()
    return <Navigate to={id ? `/ordenes/${id}` : "/ordenes/nueva"} replace />
}

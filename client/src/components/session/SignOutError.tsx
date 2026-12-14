import { useLocation, useNavigation, useSubmit } from "react-router"
import RouteError from "../RouteError"

// When changing person fails, whoever was in is still in. Trying again signs them out again,
// instead of loading the screen: that would go back to theirs, with them in
export default function SignOutError() {
    const submit = useSubmit()
    const navigation = useNavigation()
    const { pathname, search } = useLocation()

    return (
        <RouteError
            problem="No se pudo cambiar de persona: quien estaba dentro sigue dentro."
            retryWith={{
                run: () =>
                    submit(null, { method: "post", action: pathname + search, replace: true }),
                isRunning: navigation.state !== "idle"
            }}
        />
    )
}

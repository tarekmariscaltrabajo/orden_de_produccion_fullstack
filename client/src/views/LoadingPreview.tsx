import { useSearchParams } from "react-router"
import Loading from "../components/Loading"

// Only while developing: the loading screen held still, to look at it without reloading the
// app. With ?lento it shows the slow notice from the start
export default function LoadingPreview() {
    const [searchParams] = useSearchParams()
    const startSlow = searchParams.has("lento")

    // A new key when ?lento changes, so the notice follows the address
    return <Loading key={String(startSlow)} startSlow={startSlow} />
}

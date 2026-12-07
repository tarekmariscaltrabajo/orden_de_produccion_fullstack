import { getHome } from "../services/HomeService"

export async function homeLoader() {
    return getHome()
}

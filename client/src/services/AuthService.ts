import axios from "axios"
import { parse } from "valibot"
import { SignedInUserResponseSchema } from "../types/user"
import { apiConfig } from "./api"

// Apart from `api`, which sends whoever is not signed in to the sign-in screen: here a 401 is
// an answer, like a wrong PIN
const authApi = axios.create(apiConfig)

export async function getMe() {
    const { data } = await authApi.get("/api/auth/me")
    return parse(SignedInUserResponseSchema, data).data
}

export async function signIn(username: string, secret: string) {
    const { data } = await authApi.post("/api/auth/login", { username, secret })
    return parse(SignedInUserResponseSchema, data).data
}

export async function signOut() {
    await authApi.post("/api/auth/logout")
}

export async function chooseSecret(secret: string) {
    const { data } = await authApi.put("/api/auth/secret", { secret })
    return parse(SignedInUserResponseSchema, data).data
}

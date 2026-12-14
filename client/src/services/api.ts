import axios, { isAxiosError } from "axios"
import { redirect } from "react-router"
import { signInPath } from "../utils/session"

// withCredentials: the session's cookie. In development the API is on another port, and
// without it the browser would leave the cookie out
export const apiConfig = { baseURL: import.meta.env.VITE_API_URL, withCredentials: true }

export const api = axios.create(apiConfig)

// Nobody is signed in, or the session is over: any loader or action that asked goes to the
// sign-in screen, which comes back here
api.interceptors.response.use(undefined, (error) => {
    if (isAxiosError(error) && error.response?.status === 401) {
        return Promise.reject(redirect(signInPath(window.location)))
    }
    return Promise.reject(error)
})

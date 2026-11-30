import Material from "../models/Material.model"

declare global {
    namespace Express {
        interface Request {
            material?: Material
        }
    }
}

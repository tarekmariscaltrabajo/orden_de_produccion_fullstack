import Material from "../models/Material.model"
import SteelCoil from "../models/SteelCoil.model"

declare global {
    namespace Express {
        interface Request {
            material?: Material
            coil?: SteelCoil
        }
    }
}

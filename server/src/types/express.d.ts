import Material from "../models/Material.model"
import SteelCoil from "../models/SteelCoil.model"
import PartNumber from "../models/PartNumber.model"

declare global {
    namespace Express {
        interface Request {
            material?: Material
            coil?: SteelCoil
            partNumber?: PartNumber
        }
    }
}

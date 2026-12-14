import Material from "../models/Material.model"
import SteelCoil from "../models/SteelCoil.model"
import Supplier from "../models/Supplier.model"
import PartNumber from "../models/PartNumber.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import Role from "../models/Role.model"
import Session from "../models/Session.model"
import User from "../models/User.model"

declare global {
    namespace Express {
        interface Request {
            material?: Material
            supplier?: Supplier
            coil?: SteelCoil
            partNumber?: PartNumber
            die?: Die
            press?: Press
            order?: ProductionOrder
            orderHour?: ProductionOrderHour
            // Who makes the request, and their session
            user?: User
            session?: Session
            // The user in the address, for the administrator who edits them
            targetUser?: User
            // The role in the address, for the administrator who edits it
            role?: Role
        }
    }
}

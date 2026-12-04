import { Sequelize } from "sequelize-typescript"
import Material from "../models/Material.model"
import SteelCoil from "../models/SteelCoil.model"
import PartNumber from "../models/PartNumber.model"
import Die from "../models/Die.model"
import Press from "../models/Press.model"
import DiePress from "../models/DiePress.model"
import ProductionOrder from "../models/ProductionOrder.model"
import ProductionOrderPart from "../models/ProductionOrderPart.model"
import ProductionOrderHour from "../models/ProductionOrderHour.model"
import ProductionOrderHourPart from "../models/ProductionOrderHourPart.model"
import FinishedProductMovement from "../models/FinishedProductMovement.model"

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is empty or undefined. Add a valid DATABASE_URL to the .env file")
}
const db = new Sequelize(process.env.DATABASE_URL, {
    models: [
        Material,
        SteelCoil,
        PartNumber,
        Die,
        Press,
        DiePress,
        ProductionOrder,
        ProductionOrderPart,
        ProductionOrderHour,
        ProductionOrderHourPart,
        FinishedProductMovement
    ],
    logging: process.env.NODE_ENV === "development" ? console.log : false
})

export default db

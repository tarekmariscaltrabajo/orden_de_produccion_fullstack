import Die from "./Die.model"
import Material from "./Material.model"
import PartNumber from "./PartNumber.model"
import Press from "./Press.model"
import SteelCoil, { materialInclude } from "./SteelCoil.model"
import ProductionOrderPart from "./ProductionOrderPart.model"
import ProductionOrderHour from "./ProductionOrderHour.model"
import ProductionOrderHourPart from "./ProductionOrderHourPart.model"
import { literal } from "sequelize"

// Apart from the models: Die and PartNumber import each other, so an include built
// inside one of them would find the other one still undefined

// The die goes along with each part number, so a list can show its name
export const dieInclude = {
    model: Die,
    attributes: ["id", "name", "kind", "piecesPerStroke", "isActive"]
}

// The material of a die's coils
export const dieMaterialInclude = {
    model: Material,
    attributes: ["id", "code", "isActive"]
}

// The die a material's coils are for
export const materialDieInclude = {
    model: Die,
    attributes: ["id", "name", "isActive"]
}

// The presses a die can run on. Their order goes in the query's own order, as
// presses.number: a many-to-many include cannot run apart like the part numbers
export const pressesInclude = {
    model: Press,
    attributes: ["id", "number", "isActive"],
    through: { attributes: [] }
}

// The dies that can run on a press, inactive ones too, by name
export const diesInclude = {
    model: Die,
    attributes: ["id", "name", "kind", "piecesPerStroke", "isActive"],
    through: { attributes: [] }
}

// The part numbers of each die: left, right, then center, as the enum is declared
export const partNumbersInclude = {
    model: PartNumber,
    attributes: ["id", "code", "name", "position", "isActive"],
    separate: true,
    order: [
        ["position", "ASC"],
        ["code", "ASC"]
    ] as [string, string][]
}

// What goes along with an order: its coil and material, die with its material, press and part
// numbers. The part numbers in the die's order: left, right, then center
export const orderIncludes = [
    { model: SteelCoil, attributes: ["id", "folio", "status"], include: [materialInclude] },
    {
        model: Die,
        attributes: ["id", "name", "kind", "piecesPerStroke"],
        include: [{ model: Material, attributes: ["id", "code"] }]
    },
    { model: Press, attributes: ["id", "number"] },
    {
        model: ProductionOrderPart,
        attributes: ["id", "partNumberId", "position", "piecesPerStroke", "goalPieces"],
        include: [{ model: PartNumber, attributes: ["id", "code", "name"] }],
        separate: true,
        order: [["position", "ASC"]] as [string, string][]
    }
]

// The hours of an order in the plant's day, which starts at 7:00: 07:00 first, 06:00 last, so
// an order that runs into the night keeps its hours in the order they were worked
export const hoursInclude = {
    model: ProductionOrderHour,
    attributes: ["id", "hour", "shift", "createdAt", "updatedAt"],
    include: [
        {
            model: ProductionOrderHourPart,
            attributes: ["id", "orderPartId", "pieces", "scrapPieces"],
            separate: true,
            order: [["orderPartId", "ASC"]] as [string, string][]
        }
    ],
    separate: true,
    order: [[literal('("ProductionOrderHour"."hour" + 17) % 24'), "ASC"]] as [
        ReturnType<typeof literal>,
        string
    ][]
}

// The detail of an order brings its hours too; the list does not
export const orderDetailIncludes = [...orderIncludes, hoursInclude]

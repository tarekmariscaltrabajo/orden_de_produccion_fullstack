import Die from "./Die.model"
import PartNumber from "./PartNumber.model"

// Apart from the models: Die and PartNumber import each other, so an include built
// inside one of them would find the other one still undefined

// The die goes along with each part number, so a list can show its name
export const dieInclude = {
    model: Die,
    attributes: ["id", "name", "kind", "piecesPerStroke", "isActive"]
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

import Die from "./Die.model"
import PartNumber from "./PartNumber.model"
import Press from "./Press.model"

// Apart from the models: Die and PartNumber import each other, so an include built
// inside one of them would find the other one still undefined

// The die goes along with each part number, so a list can show its name
export const dieInclude = {
    model: Die,
    attributes: ["id", "name", "kind", "piecesPerStroke", "isActive"]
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

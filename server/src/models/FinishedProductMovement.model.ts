import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import PartNumber from "./PartNumber.model"
import ProductionOrder from "./ProductionOrder.model"

// Production enters when an order closes; an adjustment sets or corrects the stock; an exit
// takes pieces out to a customer
export const MOVEMENT_KINDS = ["production", "adjustment", "exit"] as const
export type MovementKind = (typeof MOVEMENT_KINDS)[number]

// A movement of finished product (PT) of a part number. Its stock is the sum of its
// quantities: positive in, negative out. A movement is never edited: a mistake is corrected
// with an adjustment
@Table({
    tableName: "finished_product_movements"
})
class FinishedProductMovement extends Model {
    @ForeignKey(() => PartNumber)
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "finished_product_movements_partNumberId_orderId_key"
    })
    declare partNumberId: number

    @Column({
        type: DataType.ENUM(...MOVEMENT_KINDS),
        allowNull: false
    })
    declare kind: MovementKind

    // In pieces: positive for what enters, negative for what leaves
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare quantity: number

    // The plant's day it happened: the day an order closed, or the one typed in
    @Column({
        type: DataType.DATEONLY,
        allowNull: false
    })
    declare day: string

    // The order a production entry came from. An order enters each part number once
    @ForeignKey(() => ProductionOrder)
    @Column({
        type: DataType.INTEGER,
        unique: "finished_product_movements_partNumberId_orderId_key"
    })
    declare orderId: number | null

    // An exit's remisión or factura
    @Column({
        type: DataType.STRING(100)
    })
    declare reference: string | null

    // Why an adjustment was made: "Conteo inicial", a physical count…
    @Column({
        type: DataType.STRING(255)
    })
    declare reason: string | null

    @BelongsTo(() => PartNumber, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare partNumber?: PartNumber

    @BelongsTo(() => ProductionOrder, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare order?: ProductionOrder
}

export default FinishedProductMovement

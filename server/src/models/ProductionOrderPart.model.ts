import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import ProductionOrder from "./ProductionOrder.model"
import PartNumber, { PART_POSITIONS, type PartPosition } from "./PartNumber.model"

// A part number an order makes, with its goal. Position and pieces per stroke are copies
// of the die's at creation, so a later change to the die does not change the order
@Table({
    tableName: "production_order_parts"
})
class ProductionOrderPart extends Model {
    @ForeignKey(() => ProductionOrder)
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_order_parts_orderId_partNumberId_key"
    })
    declare orderId: number

    @ForeignKey(() => PartNumber)
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_order_parts_orderId_partNumberId_key"
    })
    declare partNumberId: number

    @Column({
        type: DataType.ENUM(...PART_POSITIONS),
        allowNull: false
    })
    declare position: PartPosition

    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare piecesPerStroke: number

    // Strokes × pieces per stroke × (100% − the coil's scrap), rounded down
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare goalPieces: number

    @BelongsTo(() => ProductionOrder, { onUpdate: "CASCADE", onDelete: "CASCADE" })
    declare order?: ProductionOrder

    @BelongsTo(() => PartNumber, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare partNumber?: PartNumber
}

export default ProductionOrderPart

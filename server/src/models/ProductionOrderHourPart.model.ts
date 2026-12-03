import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import ProductionOrderHour from "./ProductionOrderHour.model"
import ProductionOrderPart from "./ProductionOrderPart.model"

// What one part number of the order gave in one hour: good pieces and scrap pieces
@Table({
    tableName: "production_order_hour_parts"
})
class ProductionOrderHourPart extends Model {
    @ForeignKey(() => ProductionOrderHour)
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_order_hour_parts_hourId_orderPartId_key"
    })
    declare hourId: number

    @ForeignKey(() => ProductionOrderPart)
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_order_hour_parts_hourId_orderPartId_key"
    })
    declare orderPartId: number

    // The ones that came out well. They count toward the goal
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare pieces: number

    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare scrapPieces: number

    @BelongsTo(() => ProductionOrderHour, { onUpdate: "CASCADE", onDelete: "CASCADE" })
    declare orderHour?: ProductionOrderHour

    @BelongsTo(() => ProductionOrderPart, { onUpdate: "CASCADE", onDelete: "CASCADE" })
    declare orderPart?: ProductionOrderPart
}

export default ProductionOrderHourPart

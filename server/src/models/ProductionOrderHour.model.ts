import {
    BelongsTo,
    Column,
    DataType,
    ForeignKey,
    HasMany,
    Model,
    Table
} from "sequelize-typescript"
import ProductionOrder from "./ProductionOrder.model"
import ProductionOrderHourPart from "./ProductionOrderHourPart.model"

// One line of the paper's hourly log: a clock hour of an order, with the shift it was worked
// in and what each part number gave. An order does not repeat an hour
@Table({
    tableName: "production_order_hours"
})
class ProductionOrderHour extends Model {
    @ForeignKey(() => ProductionOrder)
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_order_hours_orderId_hour_key"
    })
    declare orderId: number

    // The hour it starts: 7 is 07:00 – 08:00, 23 is 23:00 – 00:00
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_order_hours_orderId_hour_key"
    })
    declare hour: number

    // 1 or 2, proposed from the hour but any hour can take either
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare shift: number

    @BelongsTo(() => ProductionOrder, { onUpdate: "CASCADE", onDelete: "CASCADE" })
    declare order?: ProductionOrder

    @HasMany(() => ProductionOrderHourPart)
    declare parts?: ProductionOrderHourPart[]
}

export default ProductionOrderHour

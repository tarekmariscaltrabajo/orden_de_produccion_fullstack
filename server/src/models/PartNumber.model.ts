import { Table, Column, Model, DataType } from "sequelize-typescript"

// A finished piece (PT). Its stock is not a column: it will come from the orders
@Table({
    tableName: "part_numbers"
})
class PartNumber extends Model {
    @Column({
        type: DataType.STRING(50),
        allowNull: false,
        unique: true
    })
    declare code: string

    @Column({
        type: DataType.STRING(150),
        allowNull: false
    })
    declare name: string

    @Column({
        type: DataType.STRING(255)
    })
    declare notes: string | null

    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: true
    })
    declare isActive: boolean
}

export default PartNumber

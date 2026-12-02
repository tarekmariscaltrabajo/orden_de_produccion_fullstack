import { Table, Column, Model, DataType } from "sequelize-typescript"

// The plant names its presses by number. The lot of an order carries it with 2 digits
@Table({
    tableName: "presses"
})
class Press extends Model {
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: true
    })
    declare number: number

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

export default Press

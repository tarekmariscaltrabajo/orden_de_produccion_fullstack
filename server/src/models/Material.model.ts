import { Table, Column, Model, DataType } from "sequelize-typescript"

@Table({
    tableName: "materials"
})
class Material extends Model {
    @Column({
        type: DataType.STRING(50),
        allowNull: false,
        unique: true
    })
    declare code: string

    @Column({
        type: DataType.STRING(255)
    })
    declare description: string | null

    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: true
    })
    declare isActive: boolean
}

export default Material

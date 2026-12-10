import { Table, Column, Model, DataType, HasOne } from "sequelize-typescript"
import Die from "./Die.model"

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

    // The die its coils are for, if one has it. Set from the die, with the same rules: a
    // material with a die cannot be deleted
    @HasOne(() => Die, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare die?: Die
}

export default Material

import { Table, Column, Model, DataType, ForeignKey, PrimaryKey } from "sequelize-typescript"
import Die from "./Die.model"
import Press from "./Press.model"

// A press a die can run on. A die runs on one or more presses, and a press runs many dies
@Table({
    tableName: "die_presses"
})
class DiePress extends Model {
    @PrimaryKey
    @ForeignKey(() => Die)
    @Column({ type: DataType.INTEGER, allowNull: false })
    declare dieId: number

    @PrimaryKey
    @ForeignKey(() => Press)
    @Column({ type: DataType.INTEGER, allowNull: false })
    declare pressId: number
}

export default DiePress

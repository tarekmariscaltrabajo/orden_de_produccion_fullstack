import { Table, Column, Model, DataType, ForeignKey, BelongsTo } from "sequelize-typescript"
import Die from "./Die.model"

// Where the piece comes out of its die: left or right on an LR die, center on a C die
export const PART_POSITIONS = ["left", "right", "center"] as const
export type PartPosition = (typeof PART_POSITIONS)[number]

// A finished piece (PT). Its stock is not a column: it is the sum of its movements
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

    // Declared here, and not left to Sequelize, so they keep the place they have in the table:
    // a migration adds each new column after them
    @Column({ type: DataType.DATE, allowNull: false })
    declare createdAt: Date

    @Column({ type: DataType.DATE, allowNull: false })
    declare updatedAt: Date

    // A piece comes from one die only. A die takes each position once:
    // one left and one right piece on an LR die, one center piece on a C die
    @ForeignKey(() => Die)
    @Column({
        type: DataType.INTEGER,
        unique: "part_numbers_dieId_position_key"
    })
    declare dieId: number | null

    @Column({
        type: DataType.ENUM(...PART_POSITIONS),
        unique: "part_numbers_dieId_position_key"
    })
    declare position: PartPosition | null

    @BelongsTo(() => Die, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare die?: Die
}

export default PartNumber

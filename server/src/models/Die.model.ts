import { Table, Column, Model, DataType, HasMany, BelongsToMany } from "sequelize-typescript"
import PartNumber from "./PartNumber.model"
import Press from "./Press.model"
import DiePress from "./DiePress.model"

// LR: one left and one right piece per stroke, two part numbers.
// C: pieces at the center, all of the same part number
export const DIE_KINDS = ["LR", "C"] as const
export type DieKind = (typeof DIE_KINDS)[number]

// The plant names a die by its type at the end: C2 is kind C with 2 pieces per stroke
@Table({
    tableName: "dies"
})
class Die extends Model {
    @Column({
        type: DataType.STRING(80),
        allowNull: false,
        unique: true
    })
    declare name: string

    @Column({
        type: DataType.ENUM(...DIE_KINDS),
        allowNull: false
    })
    declare kind: DieKind

    // Pieces of each part number per stroke. Always 1 for an LR die for now
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        defaultValue: 1
    })
    declare piecesPerStroke: number

    // Strokes per minute. Optional: the orders hardly record it today
    @Column({
        type: DataType.INTEGER
    })
    declare speedGpm: number | null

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

    // A red card put it in repair: no new order can use it until it is released
    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: false
    })
    declare inRepair: boolean

    @HasMany(() => PartNumber)
    declare partNumbers?: PartNumber[]

    // The presses it can run on
    @BelongsToMany(() => Press, () => DiePress)
    declare presses?: Press[]
}

export default Die

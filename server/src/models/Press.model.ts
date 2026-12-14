import { literal } from "sequelize"
import { Table, Column, Model, DataType, BelongsToMany } from "sequelize-typescript"
import Die from "./Die.model"
import DiePress from "./DiePress.model"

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

    // The dies that can run on it
    @BelongsToMany(() => Die, () => DiePress)
    declare dies?: Die[]
}

// How many orders use each press: open or closed. A deactivated one was a mistake and does not
// count. Their lots carry the press's number, so while it has any the number stays
export const pressOrderCount = literal(
    `(SELECT COUNT(*)::int FROM production_orders WHERE production_orders."pressId" = "Press"."id" AND production_orders.status <> 'inactive')`
)

export default Press

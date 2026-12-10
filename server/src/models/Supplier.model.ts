import { Column, DataType, HasMany, Model, Table } from "sequelize-typescript"
import SteelCoil from "./SteelCoil.model"

// Who sells the steel: the supplier on a coil's invoice. Not deleted, deactivated
@Table({
    tableName: "suppliers"
})
class Supplier extends Model {
    // As it comes on the invoice. Unique without minding capitals
    @Column({
        type: DataType.STRING(100),
        allowNull: false,
        unique: true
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

    // The same rules as the coil's side: a supplier with coils cannot be deleted
    @HasMany(() => SteelCoil, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare coils?: SteelCoil[]
}

export default Supplier

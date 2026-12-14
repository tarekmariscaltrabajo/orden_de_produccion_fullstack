import { Column, DataType, HasMany, Model, Table } from "sequelize-typescript"
import User from "./User.model"

// What a person does in the plant: operador, inspector, almacén, líder or administrador. The
// migration creates them
@Table({
    tableName: "roles"
})
class Role extends Model {
    @Column({
        type: DataType.STRING(50),
        allowNull: false,
        unique: true
    })
    declare name: string

    // The administrator's role: the only one that manages users, and it signs in with a
    // password instead of a PIN
    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: false
    })
    declare isAdmin: boolean

    @HasMany(() => User, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare users?: User[]
}

export default Role

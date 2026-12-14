import { Column, DataType, HasMany, Model, Table } from "sequelize-typescript"
import User from "./User.model"

// What a role can be allowed to do. Looking things up is not here: whoever signs in can.
// Managing users, roles and the log is not either: only the administrator does
export const PERMISSIONS = [
    // Capture, correct and take out the hours of an open order
    "capture_hours",
    // Create and close orders
    "manage_orders",
    // Register and edit coils
    "manage_coils",
    // Finished product out to a customer
    "record_exits",
    // Let a coil of another material than the die's run
    "authorize_material",
    // Take out an order or a coil, and bring a coil back
    "deactivate",
    // Correct the stock of finished product
    "adjust_stock",
    // Materials, suppliers, part numbers, dies and presses
    "manage_catalogs"
] as const
export type Permission = (typeof PERMISSIONS)[number]

// What a person does in the plant. Five come with the tables, and the administrator can add
// more. Not deleted, deactivated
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

    // The administrator's role: it can do everything, is the only one that manages users, and
    // signs in with a password instead of a PIN
    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: false
    })
    declare isAdmin: boolean

    // Declared here so a synced table has its columns in the order of the migrated one, where
    // a migration adds each new column after them
    @Column({ type: DataType.DATE, allowNull: false })
    declare createdAt: Date

    @Column({ type: DataType.DATE, allowNull: false })
    declare updatedAt: Date

    // Empty for the administrator's role, which does not need them
    @Column({
        type: DataType.ARRAY(DataType.STRING(30)),
        allowNull: false,
        defaultValue: []
    })
    declare permissions: Permission[]

    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: true
    })
    declare isActive: boolean

    @HasMany(() => User, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare users?: User[]
}

// Everything a role can do
export const permissionsOf = (role: Role): Permission[] =>
    role.isAdmin ? [...PERMISSIONS] : role.permissions

export const can = (role: Role, permission: Permission) => permissionsOf(role).includes(permission)

export default Role

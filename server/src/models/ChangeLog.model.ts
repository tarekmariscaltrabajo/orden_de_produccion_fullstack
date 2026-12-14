import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import User from "./User.model"

// What was changed. An hour goes with its order, and a movement with its part number's
// finished product
export const CHANGE_ENTITIES = [
    "order",
    "coil",
    "finished_product",
    "material",
    "supplier",
    "part_number",
    "die",
    "press",
    "user",
    "role"
] as const

export type ChangeEntity = (typeof CHANGE_ENTITIES)[number]

export type ChangeAction =
    | "created"
    | "edited"
    | "deactivated"
    | "reactivated"
    | "closed"
    | "material_authorized"
    | "hour_captured"
    | "hour_corrected"
    | "hour_deleted"
    | "exit"
    | "adjustment"
    | "secret_reset"
    | "secret_changed"

export type ChangeValue = string | number | boolean | null
export type FieldChange = { field: string; from: ChangeValue; to: ChangeValue }

// One thing somebody did. Only added to: never edited nor deleted, so it has no updatedAt
@Table({
    tableName: "change_log",
    updatedAt: false,
    indexes: [
        { name: "change_log_entity_entityId", fields: ["entity", "entityId"] },
        { name: "change_log_createdAt", fields: ["createdAt"] }
    ]
})
class ChangeLog extends Model {
    // Null for the command that creates or rescues an administrator: nobody is signed in there
    @ForeignKey(() => User)
    @Column({ type: DataType.INTEGER })
    declare userId: number | null

    @Column({ type: DataType.STRING(30), allowNull: false })
    declare entity: ChangeEntity

    // Without a foreign key: it is the id of a different table for each entity
    @Column({ type: DataType.INTEGER, allowNull: false })
    declare entityId: number

    // What the plant calls it: the order's number, the coil's folio, a code or a name. As it
    // was then, even if it is renamed later
    @Column({ type: DataType.STRING(100), allowNull: false })
    declare label: string

    @Column({ type: DataType.STRING(30), allowNull: false })
    declare action: ChangeAction

    // Each field that changed, with names and codes instead of ids
    @Column({ type: DataType.JSONB, allowNull: false })
    declare changes: FieldChange[]

    // Which hour or movement it was
    @Column({ type: DataType.JSONB })
    declare detail: { hourId?: number; hour?: number; movementId?: number } | null

    @BelongsTo(() => User, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare user?: User
}

export default ChangeLog

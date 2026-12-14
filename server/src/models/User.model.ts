import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import Role from "./Role.model"

// A person who uses the app. Not deleted, deactivated: their name stays on what they did
@Table({
    tableName: "users"
})
class User extends Model {
    // What they type to sign in: lowercase, without accents
    @Column({
        type: DataType.STRING(30),
        allowNull: false,
        unique: true
    })
    declare username: string

    @Column({
        type: DataType.STRING(80),
        allowNull: false
    })
    declare name: string

    @ForeignKey(() => Role)
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare roleId: number

    // The hash of their PIN, or of their password if they are an administrator. Never sent out
    @Column({
        type: DataType.STRING(255),
        allowNull: false
    })
    declare secretHash: string

    // While they have the temporary one an administrator gave them
    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: true
    })
    declare mustChangeSecret: boolean

    @Column({
        type: DataType.BOOLEAN(),
        allowNull: false,
        defaultValue: true
    })
    declare isActive: boolean

    // Wrong tries in a row. At the limit they start over and the user waits until lockedUntil
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        defaultValue: 0
    })
    declare failedAttempts: number

    @Column({ type: DataType.DATE })
    declare lockedUntil: Date | null

    @Column({ type: DataType.DATE })
    declare lastLoginAt: Date | null

    @BelongsTo(() => Role, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare role?: Role
}

export default User

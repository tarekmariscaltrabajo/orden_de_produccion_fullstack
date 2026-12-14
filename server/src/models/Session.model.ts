import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import User from "./User.model"

// A signed-in browser. Its token lives only in the browser's cookie: here goes its hash, so
// reading this table does not let anyone in
@Table({
    tableName: "sessions"
})
class Session extends Model {
    @Column({
        type: DataType.STRING(64),
        allowNull: false,
        unique: true
    })
    declare tokenHash: string

    @ForeignKey(() => User)
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare userId: number

    @Column({ type: DataType.DATE, allowNull: false })
    declare expiresAt: Date

    @BelongsTo(() => User, { onUpdate: "CASCADE", onDelete: "CASCADE" })
    declare user?: User
}

export default Session

import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import Die from "./Die.model"
import ProductionOrder from "./ProductionOrder.model"

// Green: the die was left fine. Red: it needs repair, from an order's closing or sent from the
// catalog. Released: it was repaired and can run again
export const DIE_CARD_KINDS = ["green", "red", "released"] as const
export type DieCardKind = (typeof DIE_CARD_KINDS)[number]

// The longest maintenance folio taken. Numbers today, but letters go too for now
export const MAX_MAINTENANCE_FOLIO = 30

// A card in a die's history. It is never edited: the history only grows
@Table({
    tableName: "die_cards"
})
class DieCard extends Model {
    @ForeignKey(() => Die)
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare dieId: number

    @Column({
        type: DataType.ENUM(...DIE_CARD_KINDS),
        allowNull: false
    })
    declare kind: DieCardKind

    // The order that closed with it. None for a red card from the catalog or a release
    @ForeignKey(() => ProductionOrder)
    @Column({
        type: DataType.INTEGER,
        unique: "die_cards_orderId_key"
    })
    declare orderId: number | null

    // The plant's day: the day an order closed, or the one typed in
    @Column({
        type: DataType.DATEONLY,
        allowNull: false
    })
    declare day: string

    // A red card: what is wrong with the die. A release: what was repaired. A green one: none
    @Column({
        type: DataType.STRING(255)
    })
    declare reason: string | null

    // A red card's maintenance folio, when there is one
    @Column({
        type: DataType.STRING(MAX_MAINTENANCE_FOLIO)
    })
    declare maintenanceFolio: string | null

    @BelongsTo(() => Die, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare die?: Die

    @BelongsTo(() => ProductionOrder, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare order?: ProductionOrder
}

export default DieCard

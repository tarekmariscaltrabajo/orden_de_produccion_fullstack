import {
    BelongsTo,
    Column,
    DataType,
    ForeignKey,
    HasMany,
    Model,
    Table
} from "sequelize-typescript"
import SteelCoil from "./SteelCoil.model"
import Die from "./Die.model"
import Press from "./Press.model"
import ProductionOrderPart from "./ProductionOrderPart.model"
import ProductionOrderHour from "./ProductionOrderHour.model"
import { decimal } from "./decimal"
import { steelKg, strokesUsed } from "../handlers/orderMath"

// Open while it produces, closed when its steel is weighed at the end. An order created by
// mistake is not deleted: it becomes inactive, with a reason
export const ORDER_STATUSES = ["open", "closed", "inactive"] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

// Only shifts 1 and 2 are recorded: the work of shift 3 counts as shift 2
export const SHIFTS = [1, 2] as const

// The paper order FO-LO-002. It uses one coil, and keeps a copy of what it was created with,
// so a later change to the coil or the catalogs does not change it
@Table({
    tableName: "production_orders"
})
class ProductionOrder extends Model {
    // The number on the paper, typed in while paper and app live together
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: true
    })
    declare number: number

    @ForeignKey(() => SteelCoil)
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_orders_coilId_coilSequence_key"
    })
    declare coilId: number

    // The subfolio after the coil's folio: 0 for its first order, then 1, 2…
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: "production_orders_coilId_coilSequence_key"
    })
    declare coilSequence: number

    @ForeignKey(() => Die)
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare dieId: number

    @ForeignKey(() => Press)
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare pressId: number

    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare shift: number

    // The plant's day the order was created on. The lot takes its julian day
    @Column({
        type: DataType.DATEONLY,
        allowNull: false
    })
    declare orderDate: string

    // Julian day (3 digits) + press (2 digits) + shift + the coil's folio
    @Column({
        type: DataType.STRING(20),
        allowNull: false
    })
    declare lot: string

    // The steel it starts with: the coil's weight on its first order, then what the
    // previous order left
    @Column(decimal(10, 2, "startWeightKg"))
    declare startWeightKg: number

    // Copies of the coil's, at creation
    @Column(decimal(14, 10, "grossWeightKg"))
    declare grossWeightKg: number

    @Column(decimal(5, 2, "scrapPercent"))
    declare scrapPercent: number

    // Whole strokes the start weight gives
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare strokes: number

    @Column({
        type: DataType.ENUM(...ORDER_STATUSES),
        allowNull: false,
        defaultValue: "open"
    })
    declare status: OrderStatus

    @Column({
        type: DataType.STRING(255)
    })
    declare inactiveReason: string | null

    // Declared here, and not left to Sequelize, so they keep the place they have in the table:
    // a migration adds each new column after them
    @Column({ type: DataType.DATE, allowNull: false })
    declare createdAt: Date

    @Column({ type: DataType.DATE, allowNull: false })
    declare updatedAt: Date

    // The closing. Tips and tails are cut at the start and end of the coil; the paper often
    // leaves them blank, so they may be missing
    @Column({ ...decimal(10, 2, "tipsAndTailsKg"), allowNull: true })
    declare tipsAndTailsKg: number | null

    // Whether the coil's steel ran out with this order: then it is consumed. If not, its
    // leftover is weighed, and the coil's next order starts with it
    @Column({ type: DataType.BOOLEAN })
    declare steelFinished: boolean | null

    @Column({ ...decimal(10, 2, "leftoverKg"), allowNull: true })
    declare leftoverKg: number | null

    @Column({ type: DataType.DATE })
    declare closedAt: Date | null

    // A coil of another material than the die's runs only when someone in the plant
    // authorizes it: who did and why. Both null when the coil is of the die's material
    @Column({ type: DataType.STRING(80) })
    declare otherMaterialAuthorizedBy: string | null

    @Column({ type: DataType.STRING(255) })
    declare otherMaterialReason: string | null

    // The strokes its hours used and the steel they took. Only with its part numbers and hours,
    // as the detail brings them. Not stored
    @Column({
        type: DataType.VIRTUAL,
        get(this: ProductionOrder) {
            return this.parts && this.hours ? strokesUsed(this.parts, this.hours) : undefined
        }
    })
    declare strokesUsed: number | undefined

    @Column({
        type: DataType.VIRTUAL,
        get(this: ProductionOrder) {
            const used = this.strokesUsed
            return used === undefined ? undefined : steelKg(used, this.grossWeightKg)
        }
    })
    declare steelUsedKg: number | undefined

    // The coil's folio and the subfolio, as the plant writes it: 9172.0. Only with the coil
    @Column({
        type: DataType.VIRTUAL,
        get(this: ProductionOrder) {
            return this.coil ? `${this.coil.folio}.${this.coilSequence}` : undefined
        }
    })
    declare subfolio: string | undefined

    @BelongsTo(() => SteelCoil, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare coil?: SteelCoil

    @BelongsTo(() => Die, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare die?: Die

    @BelongsTo(() => Press, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare press?: Press

    // The part numbers it makes, with their goal
    @HasMany(() => ProductionOrderPart)
    declare parts?: ProductionOrderPart[]

    // What it gave, hour by hour
    @HasMany(() => ProductionOrderHour)
    declare hours?: ProductionOrderHour[]
}

export default ProductionOrder

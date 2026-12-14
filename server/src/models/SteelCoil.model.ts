import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from "sequelize-typescript"
import Material from "./Material.model"
import Supplier from "./Supplier.model"
import { decimal } from "./decimal"
import { strokes } from "../handlers/orderMath"

export const COIL_STATUSES = ["available", "in_process", "partial", "consumed", "inactive"] as const
export type CoilStatus = (typeof COIL_STATUSES)[number]

// Steel density in kg/mm³ (7.85 g/cm³)
export const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6

@Table({
    tableName: "steel_coils"
})
class SteelCoil extends Model {
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
        unique: true
    })
    declare folio: number

    @ForeignKey(() => Material)
    @Column({
        type: DataType.INTEGER,
        allowNull: false
    })
    declare materialId: number

    @Column({
        type: DataType.STRING(50),
        allowNull: false
    })
    declare invoice: string

    @Column({
        type: DataType.STRING(50),
        allowNull: false
    })
    declare coilNumber: string

    @Column(decimal(10, 2, "weightKg"))
    declare weightKg: number

    @Column(decimal(10, 4, "widthMm"))
    declare widthMm: number

    @Column(decimal(10, 4, "thicknessMm"))
    declare thicknessMm: number

    @Column(decimal(10, 4, "feedMm"))
    declare feedMm: number

    @Column(decimal(14, 10, "grossWeightKg"))
    declare grossWeightKg: number

    @Column({ ...decimal(5, 2, "scrapPercent"), defaultValue: 2 })
    declare scrapPercent: number

    @Column({
        type: DataType.ENUM(...COIL_STATUSES),
        allowNull: false,
        defaultValue: "available"
    })
    declare status: CoilStatus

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

    // Damage, an unreadable label, where it is stored
    @Column({
        type: DataType.STRING(255)
    })
    declare notes: string | null

    // Who sold it, next to its invoice. Optional while the coils of before get theirs, and it
    // can be corrected even with orders: no calculation depends on it
    @ForeignKey(() => Supplier)
    @Column({
        type: DataType.INTEGER
    })
    declare supplierId: number | null

    // Strokes the coil gives: whole pieces of steel of one feed each, as its orders count them.
    // Not stored
    @Column({
        type: DataType.VIRTUAL,
        get(this: SteelCoil) {
            const weight = this.weightKg
            const gross = this.grossWeightKg
            return weight && gross ? strokes(weight, gross) : 0
        }
    })
    declare strokes: number

    @BelongsTo(() => Material, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare material?: Material

    @BelongsTo(() => Supplier, { onUpdate: "CASCADE", onDelete: "RESTRICT" })
    declare supplier?: Supplier
}

// The material goes along with each coil, so a list can show its code
export const materialInclude = {
    model: Material,
    attributes: ["id", "code", "description", "isActive"]
}

// The supplier goes along with each coil, for its detail and the list
export const supplierInclude = {
    model: Supplier,
    attributes: ["id", "name", "isActive"]
}

// The weight of one stroke, rounded to the column's 10 decimals
export function grossWeight(widthMm: number, thicknessMm: number, feedMm: number) {
    return Number((widthMm * thicknessMm * feedMm * STEEL_DENSITY_KG_PER_MM3).toFixed(10))
}

export default SteelCoil
